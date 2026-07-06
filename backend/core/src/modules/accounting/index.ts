/**
 * Accounting Module
 * CRITICAL: Double-entry system, immutable journals
 */

import { Request, Response } from 'express';
import { getDB } from '../../shared/database';
import { EventBus } from '../../shared/events/event-bus';
import { ChartOfAccount, JournalEntry, JournalLineItem } from '../../shared/types';
import { round2, sumMoney, toCents } from '../../shared/money';
import { v4 as uuid } from 'uuid';

export class AccountingService {
  constructor(private eventBus: EventBus) {}

  /**
   * Create chart of account
   */
  async createAccount(
    tenantId: string,
    accountNumber: string,
    accountName: string,
    accountType: 'asset' | 'liability' | 'equity' | 'income' | 'expense',
  ): Promise<ChartOfAccount> {
    const db = getDB();
    const id = uuid();

    const account: ChartOfAccount = {
      id: id as any,
      tenantId,
      accountNumber,
      accountName,
      accountType,
      normalBalance: ['asset', 'expense'].includes(accountType) ? 'debit' : 'credit',
      isActive: true,
      createdAt: new Date(),
    };

    await db('chart_of_accounts').insert({
      id,
      tenant_id: tenantId,
      account_number: accountNumber,
      account_name: accountName,
      account_type: accountType,
      normal_balance: ['asset', 'expense'].includes(accountType) ? 'debit' : 'credit',
      is_active: true,
      created_at: new Date(),
    });
    return account;
  }

  /**
   * Post journal entry
   * CRITICAL: Ensures debit == credit, creates immutable record
   */
  async postJournalEntry(
    tenantId: string,
    entryDate: Date,
    description: string,
    lineItems: Array<{ chartOfAccountId: string; debit: number; credit: number }>,
    userId: string,
  ): Promise<JournalEntry> {
    const db = getDB();
    const id = uuid();

    // Round incoming amounts to cents before any arithmetic
    lineItems = lineItems.map((item) => ({
      ...item,
      debit: round2(item.debit),
      credit: round2(item.credit),
    }));

    // Validate debit == credit exactly, in integer cents (fundamental accounting rule)
    const totalDebit = sumMoney(lineItems.map((item) => item.debit));
    const totalCredit = sumMoney(lineItems.map((item) => item.credit));

    if (toCents(totalDebit) !== toCents(totalCredit)) {
      throw new Error(`Debit (${totalDebit}) does not equal Credit (${totalCredit})`);
    }

    // Start transaction
    const trx = await db.transaction();

    try {
      // Create immutable journal entry
      const entry: JournalEntry = {
        id: id as any,
        tenantId,
        entryDate,
        description,
        status: 'posted',
        totalDebit,
        totalCredit,
        createdBy: userId as any,
        createdAt: new Date(),
        postedAt: new Date(),
        postedBy: userId as any,
      };

      await trx('journal_entries').insert({
        id,
        tenant_id: tenantId,
        entry_date: entryDate,
        description,
        status: 'posted',
        total_debit: totalDebit,
        total_credit: totalCredit,
        created_by: userId,
        created_at: new Date(),
        posted_at: new Date(),
        posted_by: userId,
      });

      // Create line items
      for (const item of lineItems) {
        const lineItem: JournalLineItem = {
          id: uuid() as any,
          journalEntryId: id as any,
          chartOfAccountId: item.chartOfAccountId as any,
          debit: item.debit,
          credit: item.credit,
        };
        const lineItemId = uuid();
        await trx('journal_line_items').insert({
          id: lineItemId,
          journal_entry_id: id,
          chart_of_account_id: item.chartOfAccountId,
          debit: item.debit,
          credit: item.credit,
        });

        // Update account balance (append-only)
        await trx('account_balances').insert({
          id: uuid(),
          tenant_id: tenantId,
          account_id: item.chartOfAccountId,
          journal_entry_id: id,
          debit: item.debit,
          credit: item.credit,
          balance: round2(item.debit - item.credit), // Can be negative
          created_at: new Date(),
        });
      }

      await trx.commit();

      // Emit event
      await this.eventBus.emit('journal_entry.posted', entry, tenantId, userId);

      return entry;
    } catch (error) {
      await trx.rollback();
      throw error;
    }
  }

  /**
   * Get ledger for account
   */
  async getAccountLedger(tenantId: string, accountId: string): Promise<any[]> {
    const db = getDB();
    return db('account_balances')
      .where({ tenant_id: tenantId, account_id: accountId })
      .orderBy('created_at', 'asc');
  }

  /**
   * Get account balance
   */
  async getAccountBalance(tenantId: string, accountId: string): Promise<number> {
    const db = getDB();
    const result = await db('account_balances')
      .where({ tenant_id: tenantId, account_id: accountId })
      .sum('balance as total')
      .first() as any;

    return Number(result?.total) || 0;
  }

  /**
   * Reverse journal entry (creates offsetting entry, no deletion)
   */
  async reverseJournalEntry(tenantId: string, entryId: string, userId: string): Promise<void> {
    const db = getDB();

    // Get original entry
    const entry = await db('journal_entries').where({ tenant_id: tenantId, id: entryId }).first();
    if (!entry) throw new Error('Entry not found');

    // Get line items
    const lineItems = await db('journal_line_items').where({ journal_entry_id: entryId });

    // Create reversing entry with Dr/Cr swapped
    // pg returns decimal columns as strings, so coerce before re-posting
    const reversingLineItems = lineItems.map((item: any) => ({
      chartOfAccountId: item.chart_of_account_id,
      debit: Number(item.credit),
      credit: Number(item.debit),
    }));

    // Post reversing entry
    await this.postJournalEntry(
      tenantId,
      new Date(),
      `Reversal of: ${entry.description}`,
      reversingLineItems,
      userId,
    );

    // Mark original as reversed
    await db('journal_entries')
      .where({ tenant_id: tenantId, id: entryId })
      .update({ status: 'reversed' });
  }

  /**
   * Generate trial balance
   */
  async getTrialBalance(tenantId: string): Promise<any[]> {
    const db = getDB();

    return db.raw(`
      SELECT 
        coa.id,
        coa.account_number,
        coa.account_name,
        coa.account_type,
        coa.normal_balance,
        COALESCE(SUM(CASE WHEN jli.debit > 0 THEN jli.debit ELSE 0 END), 0) as total_debit,
        COALESCE(SUM(CASE WHEN jli.credit > 0 THEN jli.credit ELSE 0 END), 0) as total_credit
      FROM chart_of_accounts coa
      LEFT JOIN journal_line_items jli ON coa.id = jli.chart_of_account_id
      LEFT JOIN journal_entries je ON jli.journal_entry_id = je.id 
        AND je.tenant_id = ? 
        AND je.status = 'posted'
      WHERE coa.tenant_id = ?
      GROUP BY coa.id, coa.account_number, coa.account_name, coa.account_type, coa.normal_balance
      ORDER BY coa.account_number
    `, [tenantId, tenantId]);
  }
}

// API Routes
export function createAccountingRoutes(accountingService: AccountingService) {
  return {
    // POST /accounting/entries - Create journal entry
    postEntry: async (req: Request, res: Response) => {
      try {
        const { entryDate, description, lineItems } = req.body;
        const entry = await accountingService.postJournalEntry(
          req.context!.tenantId,
          new Date(entryDate),
          description,
          lineItems,
          req.context!.userId,
        );
        res.json({ success: true, data: entry });
      } catch (error: any) {
        res.status(400).json({ success: false, error: error.message });
      }
    },

    // GET /accounting/ledger/:accountId
    getLedger: async (req: Request, res: Response) => {
      const ledger = await accountingService.getAccountLedger(
        req.context!.tenantId,
        req.params.accountId,
      );
      res.json({ success: true, data: ledger });
    },

    // GET /accounting/trial-balance
    getTrialBalance: async (req: Request, res: Response) => {
      const balance = await accountingService.getTrialBalance(req.context!.tenantId);
      res.json({ success: true, data: balance });
    },
  };
}

export default AccountingService;

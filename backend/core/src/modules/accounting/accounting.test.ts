/**
 * Accounting module tests
 * Runs against a real Postgres database (TEST_DATABASE_URL, default erp_test).
 */

import { initializeDatabase, getDB } from '../../shared/database';
import { up as migrateUp, down as migrateDown } from '../../shared/database/migrations';
import { AccountingService } from './index';
import { EventBus } from '../../shared/events/event-bus';
import { toCents } from '../../shared/money';
import { v4 as uuid } from 'uuid';

const TEST_DATABASE_URL =
  process.env.TEST_DATABASE_URL || 'postgresql://localhost:5432/erp_test';

const TENANT_A = uuid();
const TENANT_B = uuid();
const USER_ID = uuid();

// EventBus stub — we only care that emit doesn't blow up
const eventBus = { emit: jest.fn().mockResolvedValue(undefined) } as unknown as EventBus;

describe('AccountingService', () => {
  let service: AccountingService;
  let cashAccountId: string;
  let revenueAccountId: string;

  beforeAll(async () => {
    const db = initializeDatabase(TEST_DATABASE_URL);
    await migrateDown(db as any);
    await migrateUp(db as any);

    service = new AccountingService(eventBus);

    const cash = await service.createAccount(TENANT_A, '1000', 'Cash', 'asset');
    const revenue = await service.createAccount(TENANT_A, '4000', 'Sales Revenue', 'income');
    cashAccountId = cash.id as any;
    revenueAccountId = revenue.id as any;
  });

  afterAll(async () => {
    await getDB().destroy();
  });

  describe('createAccount', () => {
    it('derives normal balance from account type', async () => {
      const expense = await service.createAccount(TENANT_A, '5000', 'Rent', 'expense');
      const liability = await service.createAccount(TENANT_A, '2000', 'Loans', 'liability');

      expect(expense.normalBalance).toBe('debit');
      expect(liability.normalBalance).toBe('credit');
    });
  });

  describe('postJournalEntry', () => {
    it('posts a balanced entry with line items and balances', async () => {
      const entry = await service.postJournalEntry(
        TENANT_A,
        new Date(),
        'Cash sale',
        [
          { chartOfAccountId: cashAccountId, debit: 100, credit: 0 },
          { chartOfAccountId: revenueAccountId, debit: 0, credit: 100 },
        ],
        USER_ID,
      );

      const db = getDB();
      const stored = await db('journal_entries').where({ id: entry.id }).first();
      expect(stored.status).toBe('posted');
      expect(Number(stored.total_debit)).toBe(100);
      expect(Number(stored.total_credit)).toBe(100);

      const lines = await db('journal_line_items').where({ journal_entry_id: entry.id });
      expect(lines).toHaveLength(2);

      const balances = await db('account_balances').where({ journal_entry_id: entry.id });
      expect(balances).toHaveLength(2);
      for (const row of balances) {
        expect(row.tenant_id).toBe(TENANT_A);
      }

      expect(eventBus.emit).toHaveBeenCalledWith(
        'journal_entry.posted',
        expect.anything(),
        TENANT_A,
        USER_ID,
      );
    });

    it('handles float-drift amounts exactly (0.1 + 0.2 vs 0.3)', async () => {
      const entry = await service.postJournalEntry(
        TENANT_A,
        new Date(),
        'Float drift entry',
        [
          { chartOfAccountId: cashAccountId, debit: 0.1, credit: 0 },
          { chartOfAccountId: cashAccountId, debit: 0.2, credit: 0 },
          { chartOfAccountId: revenueAccountId, debit: 0, credit: 0.3 },
        ],
        USER_ID,
      );

      expect(entry.totalDebit).toBe(0.3);
      expect(entry.totalCredit).toBe(0.3);
    });

    it('rejects an unbalanced entry', async () => {
      await expect(
        service.postJournalEntry(
          TENANT_A,
          new Date(),
          'Broken entry',
          [
            { chartOfAccountId: cashAccountId, debit: 100, credit: 0 },
            { chartOfAccountId: revenueAccountId, debit: 0, credit: 50 },
          ],
          USER_ID,
        ),
      ).rejects.toThrow(/does not equal/);

      const db = getDB();
      const broken = await db('journal_entries').where({ description: 'Broken entry' });
      expect(broken).toHaveLength(0);
    });
  });

  describe('getAccountBalance / getAccountLedger', () => {
    it('sums balances for the account', async () => {
      const balance = await service.getAccountBalance(TENANT_A, cashAccountId);
      expect(balance).toBe(100.3); // cash sale (100) + float-drift entry (0.3)
    });

    it('returns ledger rows ordered by creation', async () => {
      const ledger = await service.getAccountLedger(TENANT_A, cashAccountId);
      expect(ledger.length).toBeGreaterThanOrEqual(1);
      expect(ledger[0].account_id).toBe(cashAccountId);
    });

    it('is tenant-scoped', async () => {
      const balance = await service.getAccountBalance(TENANT_B, cashAccountId);
      expect(balance).toBe(0);

      const ledger = await service.getAccountLedger(TENANT_B, cashAccountId);
      expect(ledger).toHaveLength(0);
    });
  });

  describe('reverseJournalEntry', () => {
    it('creates an offsetting entry and marks the original reversed', async () => {
      const entry = await service.postJournalEntry(
        TENANT_A,
        new Date(),
        'To be reversed',
        [
          { chartOfAccountId: cashAccountId, debit: 40, credit: 0 },
          { chartOfAccountId: revenueAccountId, debit: 0, credit: 40 },
        ],
        USER_ID,
      );

      const balanceBefore = await service.getAccountBalance(TENANT_A, cashAccountId);
      await service.reverseJournalEntry(TENANT_A, entry.id as any, USER_ID);

      const db = getDB();
      const original = await db('journal_entries').where({ id: entry.id }).first();
      expect(original.status).toBe('reversed');

      const reversal = await db('journal_entries')
        .where({ tenant_id: TENANT_A, description: 'Reversal of: To be reversed' })
        .first();
      expect(reversal).toBeTruthy();
      expect(Number(reversal.total_debit)).toBe(40);

      // Net effect on the account is zero
      const balanceAfter = await service.getAccountBalance(TENANT_A, cashAccountId);
      expect(toCents(balanceAfter)).toBe(toCents(balanceBefore) - 4000);
    });
  });

  describe('getTrialBalance', () => {
    it('reports totals per account for the tenant', async () => {
      const result: any = await service.getTrialBalance(TENANT_A);
      const rows = result.rows ?? result;

      const cashRow = rows.find((r: any) => r.account_number === '1000');
      expect(cashRow).toBeTruthy();
      expect(Number(cashRow.total_debit)).toBeGreaterThanOrEqual(100);

      // Trial balance must balance: total debits == total credits
      const totalDebit = rows.reduce((s: number, r: any) => s + Number(r.total_debit), 0);
      const totalCredit = rows.reduce((s: number, r: any) => s + Number(r.total_credit), 0);
      expect(totalDebit).toBe(totalCredit);
    });
  });
});

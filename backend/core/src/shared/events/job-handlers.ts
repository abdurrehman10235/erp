/**
 * Queue Job Handlers
 * Registered and processed by the worker service (backend/worker).
 * The API only enqueues jobs; it never consumes them.
 */

import { Knex } from 'knex';
import { v4 as uuid } from 'uuid';
import { Queue } from './queue';
import { round2, sumMoney } from '../money';

// eslint-disable-next-line @typescript-eslint/no-var-requires
const nodemailer = require('nodemailer');

/**
 * Register all job handlers on the given queue.
 * Call from the worker before queue.process().
 */
export function registerJobHandlers(queue: Queue, db: Knex): void {
  // Invoice posted -> DR Accounts Receivable, CR Sales Revenue
  queue.registerHandler('create_invoice_journal_entry', async (data: any) => {
    const { invoiceId, tenantId, amount, userId } = data;

    const arAccount = await db('chart_of_accounts')
      .where({ tenant_id: tenantId, account_name: 'Accounts Receivable' })
      .first();
    const revenueAccount = await db('chart_of_accounts')
      .where({ tenant_id: tenantId, account_name: 'Sales Revenue' })
      .first();

    if (!arAccount || !revenueAccount) {
      throw new Error('Chart of account not found');
    }

    await createJournalEntry(db, tenantId, userId, `Invoice ${invoiceId} - AR`, [
      { accountId: arAccount.id, debit: amount, credit: 0 },
      { accountId: revenueAccount.id, debit: 0, credit: amount },
    ]);

    console.log(`✓ Invoice journal entry created for ${invoiceId}`);
  });

  // Payment received -> DR Cash, CR Accounts Receivable
  queue.registerHandler('create_payment_journal_entry', async (data: any) => {
    const { invoiceId, tenantId, amount, userId } = data;

    const cashAccount = await db('chart_of_accounts')
      .where({ tenant_id: tenantId, account_name: 'Cash' })
      .first();
    const arAccount = await db('chart_of_accounts')
      .where({ tenant_id: tenantId, account_name: 'Accounts Receivable' })
      .first();

    if (!cashAccount || !arAccount) {
      throw new Error('Chart of account not found');
    }

    await createJournalEntry(db, tenantId, userId, `Payment for invoice ${invoiceId}`, [
      { accountId: cashAccount.id, debit: amount, credit: 0 },
      { accountId: arAccount.id, debit: 0, credit: amount },
    ]);

    console.log(`✓ Payment journal entry created for ${invoiceId}`);
  });

  // Generic email job. Requires SMTP_* env vars; no-ops with a warning otherwise.
  queue.registerHandler('send-email', async (data: any) => {
    const { to, subject, text, html } = data;

    if (!process.env.SMTP_HOST) {
      console.warn(`📧 SMTP not configured (SMTP_HOST unset) — skipping email to ${to}`);
      return;
    }

    const transport = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: parseInt(process.env.SMTP_PORT || '587'),
      auth: process.env.SMTP_USER
        ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD }
        : undefined,
    });

    await transport.sendMail({
      from: process.env.SMTP_FROM || 'noreply@erp.local',
      to,
      subject,
      text,
      html,
    });

    console.log(`📧 Email sent to ${to}: ${subject}`);
  });
}

async function createJournalEntry(
  db: Knex,
  tenantId: string,
  userId: string,
  description: string,
  lines: Array<{ accountId: string; debit: number; credit: number }>,
): Promise<void> {
  const entryId = uuid();
  lines = lines.map((line) => ({
    ...line,
    debit: round2(line.debit),
    credit: round2(line.credit),
  }));
  const total = sumMoney(lines.map((line) => line.debit));
  const now = new Date();

  await db.transaction(async (trx) => {
    await trx('journal_entries').insert({
      id: entryId,
      tenant_id: tenantId,
      entry_date: now,
      description,
      status: 'posted',
      total_debit: total,
      total_credit: total,
      created_by: userId,
      posted_by: userId,
      posted_at: now,
      created_at: now,
    });

    for (const line of lines) {
      await trx('journal_line_items').insert({
        id: uuid(),
        journal_entry_id: entryId,
        chart_of_account_id: line.accountId,
        debit: line.debit,
        credit: line.credit,
      });

      await trx('account_balances').insert({
        id: uuid(),
        tenant_id: tenantId,
        account_id: line.accountId,
        journal_entry_id: entryId,
        debit: line.debit,
        credit: line.credit,
        balance: round2(line.debit - line.credit),
        created_at: now,
      });
    }
  });
}

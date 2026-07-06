/**
 * Main Application Entry Point
 * Express app setup with all modules
 */

import express, { Express, Request, Response, NextFunction } from 'express';
import cors from 'cors';
import { createClient } from 'redis';
import { initializeDatabase, getDB } from './shared/database';
import { EventBus } from './shared/events/event-bus';
import { Queue } from './shared/events/queue';
import createApiRouter from './api';
import { up as runMigrations } from './shared/database/migrations';

export async function createApp(databaseUrl: string, redisUrl: string, jwtSecret: string): Promise<Express> {
  const app = express();

  // Middleware
  app.use(cors());
  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ limit: '10mb', extended: true }));

  // Initialize database
  await initializeDatabase(databaseUrl);
  console.log('✓ Database connected');

  // Initialize Redis
  const redisClient = createClient({ url: redisUrl }) as any;
  await redisClient.connect();
  console.log('✓ Redis connected');

  // Run migrations
  const db = getDB();
  await runMigrations(db);
  console.log('✓ Migrations completed');

  // Initialize event bus
  const eventBus = new EventBus(redisClient);
  console.log('✓ Event bus initialized');

  // Initialize queue
  const queue = new Queue(redisClient, 'default-queue');
  console.log('✓ Queue initialized');

  // Event bus subscribers (cross-module)
  setupEventSubscribers(eventBus, db);

  // Queue job handlers (async processing)
  setupQueueHandlers(queue, db, eventBus);

  // API Routes
  app.use('/api', createApiRouter(redisClient, jwtSecret));

  // Error handling middleware
  app.use((err: any, req: Request, res: Response, next: NextFunction) => {
    console.error('Error:', err);
    res.status(err.status || 500).json({
      success: false,
      error: err.message || 'Internal server error',
    });
  });

  return app;
}

/**
 * Setup event subscribers
 * Cross-module event handling for accounting integration
 */
function setupEventSubscribers(eventBus: EventBus, db: any): void {
  // Invoice journal entries are created by the 'create_invoice_journal_entry'
  // queue handler (with proper line items) — the subscriber only logs.
  eventBus.subscribe('invoice.created', async (event: any) => {
    console.log(`✓ Invoice ${event.id} created`);
  });

  // When stock movement occurs, potentially trigger reorder
  eventBus.subscribe('stock.out', async (event: any) => {
    try {
      const { productId, warehouseId, quantity } = event;

      // Check if below reorder point
      const stock = await db('stock_levels')
        .where({ tenant_id: event.tenantId, product_id: productId, warehouse_id: warehouseId })
        .first();

      if (stock && stock.quantity - quantity < stock.reorder_point) {
        // Emit low stock alert
        await eventBus.emit('stock.low_alert', { productId, warehouseId }, event.tenantId, event.userId);
        console.log(`⚠ Low stock alert for product ${productId}`);
      }
    } catch (error) {
      console.error('Error processing stock movement:', error);
    }
  });

  // Payment journal entries are created by the 'create_payment_journal_entry'
  // queue handler (with proper line items) — the subscriber only logs.
  eventBus.subscribe('invoice.paid', async (event: any) => {
    console.log(`✓ Payment received for invoice ${event.invoiceId}`);
  });

  // When PO is received, create stock movements
  eventBus.subscribe('purchase_order.received', async (event: any) => {
    try {
      console.log(`✓ Purchase order ${event.poId} received`);
    } catch (error) {
      console.error('Error processing PO receipt:', error);
    }
  });
}

/**
 * Setup queue job handlers
 * Process async tasks from queue
 */
function setupQueueHandlers(queue: Queue, db: any, eventBus: EventBus): void {
  // Create invoice journal entry job
  queue.registerHandler('create_invoice_journal_entry', async (data: any) => {
    try {
      const { invoiceId, tenantId, customerId, amount, userId } = data;

      // Get chart of account IDs (would be seeded data)
      const arAccount = await db('chart_of_accounts')
        .where({ tenant_id: tenantId, account_name: 'Accounts Receivable' })
        .first();
      const revenueAccount = await db('chart_of_accounts')
        .where({ tenant_id: tenantId, account_name: 'Sales Revenue' })
        .first();

      if (!arAccount || !revenueAccount) {
        throw new Error('Chart of account not found');
      }

      // Create journal entry
      const entryId = require('uuid').v4();
      await db('journal_entries').insert({
        id: entryId,
        tenant_id: tenantId,
        entry_date: new Date(),
        description: `Invoice ${invoiceId} - AR`,
        status: 'posted',
        total_debit: amount,
        total_credit: amount,
        created_by: userId,
        posted_by: userId,
        posted_at: new Date(),
        created_at: new Date(),
      });

      // Create line items
      await db('journal_line_items').insert({
        id: require('uuid').v4(),
        journal_entry_id: entryId,
        chart_of_account_id: arAccount.id,
        debit: amount,
        credit: 0,
      });

      await db('journal_line_items').insert({
        id: require('uuid').v4(),
        journal_entry_id: entryId,
        chart_of_account_id: revenueAccount.id,
        debit: 0,
        credit: amount,
      });

      console.log(`✓ Invoice journal entry created for ${invoiceId}`);
    } catch (error) {
      console.error('Error creating invoice journal entry:', error);
      throw error; // Re-throw for queue retry
    }
  });

  // Create payment journal entry job
  queue.registerHandler('create_payment_journal_entry', async (data: any) => {
    try {
      const { invoiceId, tenantId, amount, userId } = data;

      // Get accounts
      const cashAccount = await db('chart_of_accounts')
        .where({ tenant_id: tenantId, account_name: 'Cash' })
        .first();
      const arAccount = await db('chart_of_accounts')
        .where({ tenant_id: tenantId, account_name: 'Accounts Receivable' })
        .first();

      if (!cashAccount || !arAccount) {
        throw new Error('Chart of account not found');
      }

      // Create journal entry
      const entryId = require('uuid').v4();
      await db('journal_entries').insert({
        id: entryId,
        tenant_id: tenantId,
        entry_date: new Date(),
        description: `Payment for invoice ${invoiceId}`,
        status: 'posted',
        total_debit: amount,
        total_credit: amount,
        created_by: userId,
        posted_by: userId,
        posted_at: new Date(),
        created_at: new Date(),
      });

      // Create line items
      await db('journal_line_items').insert({
        id: require('uuid').v4(),
        journal_entry_id: entryId,
        chart_of_account_id: cashAccount.id,
        debit: amount,
        credit: 0,
      });

      await db('journal_line_items').insert({
        id: require('uuid').v4(),
        journal_entry_id: entryId,
        chart_of_account_id: arAccount.id,
        debit: 0,
        credit: amount,
      });

      console.log(`✓ Payment journal entry created for ${invoiceId}`);
    } catch (error) {
      console.error('Error creating payment journal entry:', error);
      throw error;
    }
  });

  // Send email job (placeholder)
  queue.registerHandler('send-invoice', async (data: any) => {
    console.log(`📧 Sending invoice email to customer ${data.customerId}`);
    // In real implementation, use nodemailer or SendGrid
  });

  // Low stock notification
  queue.registerHandler('low_stock_notification', async (data: any) => {
    console.log(`⚠ Low stock alert: ${data.productId} in ${data.warehouseId}`);
    // In real implementation, send SMS/email notification
  });
}

export default createApp;

/**
 * Main Application Entry Point
 * Express app setup with all modules
 */

import express, { Express, Request, Response, NextFunction } from 'express';
import cors from 'cors';
import { createClient } from 'redis';
import { initializeDatabase, getDB } from './shared/database';
import { EventBus } from './shared/events/event-bus';
import { Queue, JOB_QUEUE_NAME } from './shared/events/queue';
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

  // Initialize queue (jobs are consumed by the worker service)
  const queue = new Queue(redisClient, JOB_QUEUE_NAME);
  console.log('✓ Queue initialized');

  // Event bus subscribers (cross-module)
  setupEventSubscribers(eventBus, db);

  // API Routes — services share this eventBus/queue so subscribers actually fire
  app.use('/api', createApiRouter(jwtSecret, eventBus, queue));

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
    console.log(`✓ Invoice ${event.payload.id} created`);
  });

  // When stock movement occurs, potentially trigger reorder
  eventBus.subscribe('stock.out', async (event: any) => {
    try {
      // Handlers receive a DomainEvent envelope; module data lives in payload
      const { productId, warehouseId, quantity } = event.payload;

      // Check if below reorder point
      const stock = await db('stock_levels')
        .where({ tenant_id: event.tenantId, product_id: productId, warehouse_id: warehouseId })
        .first();

      if (stock && stock.quantity < stock.reorder_point) {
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
    console.log(`✓ Payment received for invoice ${event.payload.invoiceId}`);
  });

  // When PO is received, log receipt (stock movements are created inline)
  eventBus.subscribe('purchase_order.received', async (event: any) => {
    console.log(`✓ Purchase order ${event.payload.poId} received`);
  });
}

export default createApp;

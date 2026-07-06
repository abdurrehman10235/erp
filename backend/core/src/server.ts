#!/usr/bin/env node

/**
 * Server Start Script
 * Initialize and run Express server
 */

import createApp from './index';

const databaseUrl = process.env.DATABASE_URL || 'postgresql://erp_user:password@localhost:5432/erp_db';
const redisUrl = process.env.REDIS_URL || 'redis://localhost:6379';
const jwtSecret = process.env.JWT_SECRET || 'your-secret-key-change-in-production';
const port = parseInt(process.env.PORT || '3000');

async function start() {
  try {
    console.log('🚀 Starting ERP Backend...\n');

    const app = await createApp(databaseUrl, redisUrl, jwtSecret);

    app.listen(port, () => {
      console.log(`\n✅ Server running on http://localhost:${port}`);
      console.log(`📚 API Documentation: http://localhost:${port}/api-docs`);
      console.log('\n📋 Available endpoints:');
      console.log('  POST   /api/identity/register');
      console.log('  POST   /api/identity/login');
      console.log('  POST   /api/accounting/entries');
      console.log('  GET    /api/accounting/trial-balance');
      console.log('  POST   /api/sales/invoices');
      console.log('  POST   /api/sales/invoices/:id/payment');
      console.log('  POST   /api/inventory/movements');
      console.log('  POST   /api/procurement/purchase-orders');
      console.log('  POST   /api/hr/employees');
      console.log('  GET    /api/analytics/revenue');
      console.log('\n');
    });
  } catch (error) {
    console.error('❌ Failed to start server:', error);
    process.exit(1);
  }
}

start();

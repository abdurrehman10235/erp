#!/usr/bin/env node

/**
 * Server Start Script
 * Initialize and run Express server
 */

import 'dotenv/config';
import createApp from './index';

const databaseUrl = process.env.DATABASE_URL || 'postgresql://erp_user:password@localhost:5432/erp_db';
const redisUrl = process.env.REDIS_URL || 'redis://localhost:6379';
const port = parseInt(process.env.PORT || '3000');

if (!process.env.JWT_SECRET) {
  console.error('❌ JWT_SECRET is not set. Refusing to start with an insecure default.');
  console.error('   Set it in your environment or .env file, e.g.: JWT_SECRET=$(openssl rand -hex 32)');
  process.exit(1);
}
const jwtSecret: string = process.env.JWT_SECRET;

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

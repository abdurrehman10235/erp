/**
 * Migration Runner
 * Executes database migrations
 */

import { initializeDatabase } from './index';
import { up, down } from './migrations';

const databaseUrl = process.env.DATABASE_URL || 'postgresql://erp_user:password@localhost:5432/erp_db';

async function migrate() {
  try {
    console.log('🚀 Running database migrations...\n');

    // Initialize database
    const db = await initializeDatabase(databaseUrl);

    // Run migrations
    await up(db);

    console.log('\n✅ Migrations completed successfully!\n');
    process.exit(0);
  } catch (error) {
    console.error('❌ Migration failed:', error);
    process.exit(1);
  }
}

migrate();

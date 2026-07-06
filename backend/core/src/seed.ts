/**
 * Database Seed Script
 * Creates demo data for testing
 */

import 'dotenv/config';
import { getDB, initializeDatabase } from './shared/database';
import { IdentityService } from './modules/identity';
import { AccountingService } from './modules/accounting';
import { SalesService } from './modules/sales';
import { v4 as uuid } from 'uuid';
import * as bcrypt from 'bcrypt';

const TENANT_ID = '550e8400-e29b-41d4-a716-446655440000'; // Fixed UUID format

const JWT_SECRET = process.env.JWT_SECRET || 'demo-secret'; // only used for hashing setup, never issues tokens
const DATABASE_URL = process.env.DATABASE_URL || 'postgresql://localhost/erp_db';

export async function seedDatabase() {
  const db = getDB();
  const identityService = new IdentityService(JWT_SECRET);
  const accountingService = new AccountingService(null as any);

  try {
    console.log('🌱 Starting database seed...\n');

    // 1. Create tenant (in real system, this would be a Tenants table)
    console.log('📋 Creating tenant...');
    const tenantId = TENANT_ID;

    // 2. Create users
    console.log('👤 Creating users...');
    const adminUser = await identityService.createUser(
      tenantId,
      'admin@erp.local',
      'Admin@123!',
      'Admin User',
    );

    const salesUser = await identityService.createUser(
      tenantId,
      'sales@erp.local',
      'Sales@123!',
      'Sales Manager',
    );

    const accountantUser = await identityService.createUser(
      tenantId,
      'accountant@erp.local',
      'Account@123!',
      'Chief Accountant',
    );

    // 3. Create roles
    console.log('🔐 Creating roles...');
    const adminRole = await identityService.createRole(tenantId, 'admin', 'System Administrator');
    const salesRole = await identityService.createRole(tenantId, 'sales', 'Sales Department');
    const accountingRole = await identityService.createRole(tenantId, 'accounting', 'Finance Department');

    // 4. Assign roles to users
    console.log('🔗 Assigning roles to users...');
    await identityService.assignRoleToUser(tenantId, (adminUser as any).id, (adminRole as any).id);
    await identityService.assignRoleToUser(tenantId, (salesUser as any).id, (salesRole as any).id);
    await identityService.assignRoleToUser(tenantId, (accountantUser as any).id, (accountingRole as any).id);

    // 5. Create Chart of Accounts
    console.log('📊 Creating chart of accounts...');
    const accounts = await Promise.all([
      accountingService.createAccount(tenantId, '1000', 'Cash', 'asset'),
      accountingService.createAccount(tenantId, '1100', 'Accounts Receivable', 'asset'),
      accountingService.createAccount(tenantId, '1200', 'Inventory', 'asset'),
      accountingService.createAccount(tenantId, '2000', 'Accounts Payable', 'liability'),
      accountingService.createAccount(tenantId, '2100', 'Accrued Expenses', 'liability'),
      accountingService.createAccount(tenantId, '3000', 'Equity', 'equity'),
      accountingService.createAccount(tenantId, '4000', 'Sales Revenue', 'income'),
      accountingService.createAccount(tenantId, '4100', 'Service Revenue', 'income'),
      accountingService.createAccount(tenantId, '5000', 'Cost of Goods Sold', 'expense'),
      accountingService.createAccount(tenantId, '5100', 'Salaries & Wages', 'expense'),
      accountingService.createAccount(tenantId, '5200', 'Rent Expense', 'expense'),
      accountingService.createAccount(tenantId, '5300', 'Utilities Expense', 'expense'),
      accountingService.createAccount(tenantId, '5400', 'Office Supplies', 'expense'),
    ]);

    // 6. Create sample products
    console.log('📦 Creating products...');
    const products = await Promise.all([
      db('products').insert({
        id: uuid(),
        tenant_id: tenantId,
        sku: 'PROD-001',
        name: 'Widget A',
        description: 'Standard widget',
        cost_price: 25.00,
        selling_price: 49.99,
        status: 'active',
        created_at: new Date(),
      } as any).returning('id'),
      db('products').insert({
        id: uuid(),
        tenant_id: tenantId,
        sku: 'PROD-002',
        name: 'Widget B',
        description: 'Premium widget',
        cost_price: 50.00,
        selling_price: 99.99,
        status: 'active',
        created_at: new Date(),
      } as any).returning('id'),
      db('products').insert({
        id: uuid(),
        tenant_id: tenantId,
        sku: 'PROD-003',
        name: 'Service Package',
        description: 'Consulting service',
        cost_price: 0.00,
        selling_price: 299.99,
        status: 'active',
        created_at: new Date(),
      } as any).returning('id'),
    ]);

    // 7. Create sample customers
    console.log('👥 Creating customers...');
    const customers = await Promise.all([
      db('customers').insert({
        id: uuid(),
        tenant_id: tenantId,
        name: 'Acme Corporation',
        email: 'contact@acme.com',
        phone: '+1-555-0001',
        status: 'active',
        created_at: new Date(),
      } as any).returning('id'),
      db('customers').insert({
        id: uuid(),
        tenant_id: tenantId,
        name: 'TechStart Inc',
        email: 'hello@techstart.com',
        phone: '+1-555-0002',
        status: 'active',
        created_at: new Date(),
      } as any).returning('id'),
    ]);

    // 8. Create sample stock levels
    console.log('📍 Creating initial stock...');
    await Promise.all([
      db('stock_levels').insert({
        id: uuid(),
        tenant_id: tenantId,
        product_id: products[0][0].id,
        warehouse_id: 'warehouse-main',
        quantity: 100,
        reserved_quantity: 0,
        reorder_point: 20,
        last_updated: new Date(),
      } as any),
      db('stock_levels').insert({
        id: uuid(),
        tenant_id: tenantId,
        product_id: products[1][0].id,
        warehouse_id: 'warehouse-main',
        quantity: 50,
        reserved_quantity: 0,
        reorder_point: 10,
        last_updated: new Date(),
      } as any),
    ]);

    // 9. Create sample employees
    console.log('👨‍💼 Creating employees...');
    const employees = await Promise.all([
      db('employees').insert({
        id: uuid(),
        tenant_id: tenantId,
        email: 'john@erp.local',
        first_name: 'John',
        last_name: 'Sales',
        department: 'Sales',
        position: 'Sales Rep',
        salary: 50000.00,
        hire_date: new Date('2023-01-15'),
        status: 'active',
        created_at: new Date(),
      } as any).returning('id'),
      db('employees').insert({
        id: uuid(),
        tenant_id: tenantId,
        email: 'jane@erp.local',
        first_name: 'Jane',
        last_name: 'Accountant',
        department: 'Finance',
        position: 'Senior Accountant',
        salary: 70000.00,
        hire_date: new Date('2022-06-01'),
        status: 'active',
        created_at: new Date(),
      } as any).returning('id'),
    ]);

    console.log('\n✅ Database seed completed!\n');
    console.log('📝 Demo Credentials:');
    console.log(`   Admin:      admin@erp.local / Admin@123!`);
    console.log(`   Sales:      sales@erp.local / Sales@123!`);
    console.log(`   Accountant: accountant@erp.local / Account@123!`);
    console.log(`\n📊 Sample Data Created:`);
    console.log(`   - 3 Users with different roles`);
    console.log(`   - 3 Roles (admin, sales, accounting)`);
    console.log(`   - 13 Chart of Accounts`);
    console.log(`   - 3 Products`);
    console.log(`   - 2 Customers`);
    console.log(`   - Initial stock levels`);
    console.log(`   - 2 Employees`);
    console.log(`\n🚀 Ready to start! Login with demo credentials.\n`);
  } catch (error) {
    console.error('❌ Seed failed:', error);
    throw error;
  }
}

// Run if called directly
if (require.main === module) {
  (async () => {
    try {
      await initializeDatabase(DATABASE_URL);
      await seedDatabase();
      process.exit(0);
    } catch (err) {
      console.error(err);
      process.exit(1);
    }
  })();
}

export default seedDatabase;

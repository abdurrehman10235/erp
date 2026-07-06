/**
 * Database Migrations
 * Knex migration files for table creation
 */

import { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  // 1. USERS TABLE
  if (!(await knex.schema.hasTable('users'))) {
    await knex.schema.createTable('users', (table) => {
      table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
      table.uuid('tenant_id').notNullable();
      table.string('email').notNullable().unique();
      table.string('password_hash').notNullable();
      table.string('name').notNullable();
      table.boolean('is_active').defaultTo(true);
      table.timestamp('created_at').defaultTo(knex.fn.now());
      table.timestamp('updated_at').defaultTo(knex.fn.now());
      table.index('tenant_id');
    });
  }

  // 2. ROLES TABLE
  if (!(await knex.schema.hasTable('roles'))) {
    await knex.schema.createTable('roles', (table) => {
      table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
      table.uuid('tenant_id').notNullable();
      table.string('name').notNullable();
      table.text('description');
      table.timestamp('created_at').defaultTo(knex.fn.now());
      table.timestamp('updated_at').defaultTo(knex.fn.now());
      table.unique(['tenant_id', 'name']);
    });
  }

  // 3. PERMISSIONS TABLE
  if (!(await knex.schema.hasTable('permissions'))) {
    await knex.schema.createTable('permissions', (table) => {
      table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
      table.uuid('tenant_id').notNullable();
      table.string('name').notNullable();
      table.text('description');
      table.timestamp('created_at').defaultTo(knex.fn.now());
      table.timestamp('updated_at').defaultTo(knex.fn.now());
      table.unique(['tenant_id', 'name']);
    });
  }

  // 4. USER_ROLES TABLE
  if (!(await knex.schema.hasTable('user_roles'))) {
    await knex.schema.createTable('user_roles', (table) => {
      table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
      table.uuid('user_id').notNullable().references('id').inTable('users').onDelete('CASCADE');
      table.uuid('role_id').notNullable().references('id').inTable('roles').onDelete('CASCADE');
      table.uuid('tenant_id').notNullable();
      table.unique(['user_id', 'role_id']);
    });
  }

  // 5. ROLE_PERMISSIONS TABLE
  if (!(await knex.schema.hasTable('role_permissions'))) {
    await knex.schema.createTable('role_permissions', (table) => {
      table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
      table.uuid('role_id').notNullable().references('id').inTable('roles').onDelete('CASCADE');
      table.uuid('permission_id').notNullable().references('id').inTable('permissions').onDelete('CASCADE');
      table.unique(['role_id', 'permission_id']);
    });
  }

  // 6. CHART_OF_ACCOUNTS TABLE
  if (!(await knex.schema.hasTable('chart_of_accounts'))) {
    await knex.schema.createTable('chart_of_accounts', (table) => {
      table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
      table.uuid('tenant_id').notNullable();
      table.string('account_number').notNullable();
      table.string('account_name').notNullable();
      table.enum('account_type', ['asset', 'liability', 'equity', 'income', 'expense']).notNullable();
      table.enum('normal_balance', ['debit', 'credit']).notNullable();
      table.boolean('is_active').defaultTo(true);
      table.timestamp('created_at').defaultTo(knex.fn.now());
      table.timestamp('updated_at').defaultTo(knex.fn.now());
      table.unique(['tenant_id', 'account_number']);
    });
  }

  // 7. JOURNAL_ENTRIES TABLE
  if (!(await knex.schema.hasTable('journal_entries'))) {
    await knex.schema.createTable('journal_entries', (table) => {
      table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
      table.uuid('tenant_id').notNullable();
      table.date('entry_date').notNullable();
      table.text('description').notNullable();
      table.enum('status', ['draft', 'posted', 'reversed']).defaultTo('draft');
      table.decimal('total_debit', 14, 2).notNullable();
      table.decimal('total_credit', 14, 2).notNullable();
      table.uuid('created_by').notNullable();
      table.uuid('posted_by');
      table.timestamp('posted_at');
      table.timestamp('created_at').defaultTo(knex.fn.now());
      table.timestamp('updated_at').defaultTo(knex.fn.now());
      table.index('tenant_id');
      table.index('entry_date');
    });
  }

  // 8. JOURNAL_LINE_ITEMS TABLE
  if (!(await knex.schema.hasTable('journal_line_items'))) {
    await knex.schema.createTable('journal_line_items', (table) => {
      table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
      table.uuid('journal_entry_id').notNullable().references('id').inTable('journal_entries').onDelete('CASCADE');
      table.uuid('chart_of_account_id').notNullable().references('id').inTable('chart_of_accounts');
      table.decimal('debit', 14, 2).defaultTo(0);
      table.decimal('credit', 14, 2).defaultTo(0);
    });
  }

  // 9. ACCOUNT_BALANCES TABLE (append-only ledger)
  if (!(await knex.schema.hasTable('account_balances'))) {
    await knex.schema.createTable('account_balances', (table) => {
      table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
      table.uuid('account_id').notNullable().references('id').inTable('chart_of_accounts');
      table.uuid('journal_entry_id').notNullable().references('id').inTable('journal_entries');
      table.uuid('tenant_id').notNullable();
      table.decimal('debit', 14, 2).defaultTo(0);
      table.decimal('credit', 14, 2).defaultTo(0);
      table.decimal('balance', 14, 2).notNullable();
      table.timestamp('created_at').defaultTo(knex.fn.now());
      table.index('account_id');
      table.index('tenant_id');
    });
  }

  // 10. CUSTOMERS TABLE
  if (!(await knex.schema.hasTable('customers'))) {
    await knex.schema.createTable('customers', (table) => {
      table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
      table.uuid('tenant_id').notNullable();
      table.string('name').notNullable();
      table.string('email');
      table.string('phone');
      table.enum('status', ['active', 'inactive']).defaultTo('active');
      table.timestamp('created_at').defaultTo(knex.fn.now());
      table.timestamp('updated_at').defaultTo(knex.fn.now());
      table.index('tenant_id');
    });
  }

  // 11. INVOICES TABLE
  if (!(await knex.schema.hasTable('invoices'))) {
    await knex.schema.createTable('invoices', (table) => {
      table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
      table.uuid('tenant_id').notNullable();
      table.uuid('customer_id').notNullable().references('id').inTable('customers');
      table.string('invoice_number').notNullable().unique();
      table.date('invoice_date').notNullable();
      table.date('due_date').notNullable();
      table.decimal('subtotal', 14, 2).notNullable();
      table.decimal('tax', 14, 2).notNullable();
      table.decimal('total', 14, 2).notNullable();
      table.enum('status', ['draft', 'sent', 'paid', 'cancelled']).defaultTo('draft');
      table.timestamp('created_at').defaultTo(knex.fn.now());
      table.timestamp('updated_at').defaultTo(knex.fn.now());
      table.index('tenant_id');
      table.index('customer_id');
    });
  }

  // 12. INVOICE_LINE_ITEMS TABLE
  if (!(await knex.schema.hasTable('invoice_line_items'))) {
    await knex.schema.createTable('invoice_line_items', (table) => {
      table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
      table.uuid('invoice_id').notNullable().references('id').inTable('invoices').onDelete('CASCADE');
      table.text('description').notNullable();
      table.integer('quantity').notNullable();
      table.decimal('unit_price', 14, 2).notNullable();
      table.decimal('line_total', 14, 2).notNullable();
    });
  }

  // 13. PAYMENTS TABLE
  if (!(await knex.schema.hasTable('payments'))) {
    await knex.schema.createTable('payments', (table) => {
      table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
      table.uuid('tenant_id').notNullable();
      table.uuid('invoice_id').notNullable().references('id').inTable('invoices');
      table.decimal('amount', 14, 2).notNullable();
      table.string('payment_method').notNullable();
      table.date('payment_date').notNullable();
      table.timestamp('created_at').defaultTo(knex.fn.now());
      table.timestamp('updated_at').defaultTo(knex.fn.now());
      table.index('tenant_id');
      table.index('invoice_id');
    });
  }

  // 14. PRODUCTS TABLE
  if (!(await knex.schema.hasTable('products'))) {
    await knex.schema.createTable('products', (table) => {
      table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
      table.uuid('tenant_id').notNullable();
      table.string('sku').notNullable().unique();
      table.string('name').notNullable();
      table.text('description');
      table.decimal('cost_price', 14, 2).notNullable();
      table.decimal('selling_price', 14, 2).notNullable();
      table.enum('status', ['active', 'inactive']).defaultTo('active');
      table.timestamp('created_at').defaultTo(knex.fn.now());
      table.timestamp('updated_at').defaultTo(knex.fn.now());
      table.index('tenant_id');
    });
  }

  // 15. STOCK_LEVELS TABLE
  if (!(await knex.schema.hasTable('stock_levels'))) {
    await knex.schema.createTable('stock_levels', (table) => {
      table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
      table.uuid('tenant_id').notNullable();
      table.uuid('product_id').notNullable().references('id').inTable('products');
      table.string('warehouse_id').notNullable();
      table.integer('quantity').notNullable().defaultTo(0);
      table.integer('reserved_quantity').notNullable().defaultTo(0);
      table.integer('reorder_point').defaultTo(10);
      table.timestamp('last_updated').defaultTo(knex.fn.now());
      table.unique(['tenant_id', 'product_id', 'warehouse_id']);
    });
  }

  // 16. STOCK_MOVEMENTS TABLE
  if (!(await knex.schema.hasTable('stock_movements'))) {
    await knex.schema.createTable('stock_movements', (table) => {
      table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
      table.uuid('tenant_id').notNullable();
      table.uuid('product_id').notNullable().references('id').inTable('products');
      table.string('warehouse_id').notNullable();
      table.enum('movement_type', ['in', 'out', 'adjustment', 'transfer']).notNullable();
      table.integer('quantity').notNullable();
      table.jsonb('reference').notNullable();
      table.timestamp('created_at').defaultTo(knex.fn.now());
      table.index('tenant_id');
      table.index('product_id');
    });
  }

  // 17. VENDORS TABLE
  if (!(await knex.schema.hasTable('vendors'))) {
    await knex.schema.createTable('vendors', (table) => {
      table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
      table.uuid('tenant_id').notNullable();
      table.string('name').notNullable();
      table.string('contact_person');
      table.string('email');
      table.string('terms');
      table.boolean('is_active').defaultTo(true);
      table.timestamp('created_at').defaultTo(knex.fn.now());
      table.timestamp('updated_at').defaultTo(knex.fn.now());
      table.index('tenant_id');
    });
  }

  // 18. PURCHASE_ORDERS TABLE
  if (!(await knex.schema.hasTable('purchase_orders'))) {
    await knex.schema.createTable('purchase_orders', (table) => {
      table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
      table.uuid('tenant_id').notNullable();
      table.uuid('vendor_id').notNullable().references('id').inTable('vendors');
      table.string('po_number').notNullable().unique();
      table.decimal('total', 14, 2).notNullable();
      table.enum('status', ['draft', 'sent', 'received', 'cancelled']).defaultTo('draft');
      table.uuid('created_by').notNullable();
      table.timestamp('created_at').defaultTo(knex.fn.now());
      table.timestamp('updated_at').defaultTo(knex.fn.now());
      table.index('tenant_id');
    });
  }

  // 19. PO_LINE_ITEMS TABLE
  if (!(await knex.schema.hasTable('po_line_items'))) {
    await knex.schema.createTable('po_line_items', (table) => {
      table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
      table.uuid('purchase_order_id').notNullable().references('id').inTable('purchase_orders').onDelete('CASCADE');
      table.uuid('product_id').notNullable().references('id').inTable('products');
      table.integer('quantity').notNullable();
      table.decimal('unit_price', 14, 2).notNullable();
      table.decimal('line_total', 14, 2).notNullable();
    });
  }

  // 20. EMPLOYEES TABLE
  if (!(await knex.schema.hasTable('employees'))) {
    await knex.schema.createTable('employees', (table) => {
      table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
      table.uuid('tenant_id').notNullable();
      table.string('email').notNullable();
      table.string('first_name').notNullable();
      table.string('last_name').notNullable();
      table.string('department').notNullable();
      table.string('position').notNullable();
      table.decimal('salary', 14, 2).notNullable();
      table.date('hire_date').notNullable();
      table.enum('status', ['active', 'inactive', 'on_leave']).defaultTo('active');
      table.timestamp('created_at').defaultTo(knex.fn.now());
      table.timestamp('updated_at').defaultTo(knex.fn.now());
      table.index('tenant_id');
    });
  }

  // 21. LEAVE_REQUESTS TABLE
  if (!(await knex.schema.hasTable('leave_requests'))) {
    await knex.schema.createTable('leave_requests', (table) => {
      table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
      table.uuid('tenant_id').notNullable();
      table.uuid('employee_id').notNullable().references('id').inTable('employees');
      table.date('start_date').notNullable();
      table.date('end_date').notNullable();
      table.integer('days').notNullable();
      table.text('reason');
      table.enum('status', ['pending', 'approved', 'rejected']).defaultTo('pending');
      table.uuid('approved_by');
      table.timestamp('approved_at');
      table.timestamp('created_at').defaultTo(knex.fn.now());
      table.timestamp('updated_at').defaultTo(knex.fn.now());
      table.index('tenant_id');
    });
  }

  // 22. ATTENDANCE TABLE
  if (!(await knex.schema.hasTable('attendance'))) {
    await knex.schema.createTable('attendance', (table) => {
      table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
      table.uuid('tenant_id').notNullable();
      table.uuid('employee_id').notNullable().references('id').inTable('employees');
      table.date('date').notNullable();
      table.enum('status', ['present', 'absent', 'leave']).notNullable();
      table.timestamp('created_at').defaultTo(knex.fn.now());
      table.index('tenant_id');
      table.unique(['employee_id', 'date']);
    });
  }

  // 23. PAYROLL TABLE
  if (!(await knex.schema.hasTable('payroll'))) {
    await knex.schema.createTable('payroll', (table) => {
      table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
      table.uuid('tenant_id').notNullable();
      table.uuid('employee_id').notNullable().references('id').inTable('employees');
      table.date('month').notNullable();
      table.decimal('gross_salary', 14, 2).notNullable();
      table.decimal('tax', 14, 2).notNullable();
      table.decimal('net_salary', 14, 2).notNullable();
      table.integer('days_worked').notNullable();
      table.enum('status', ['calculated', 'processed']).defaultTo('calculated');
      table.timestamp('processed_at');
      table.timestamp('created_at').defaultTo(knex.fn.now());
      table.timestamp('updated_at').defaultTo(knex.fn.now());
      table.index('tenant_id');
    });
  }
}

export async function down(knex: Knex): Promise<void> {
  // Drop all tables in correct order (reverse of creation)
  const tables = [
    'payroll',
    'attendance',
    'leave_requests',
    'employees',
    'po_line_items',
    'purchase_orders',
    'vendors',
    'stock_movements',
    'stock_levels',
    'products',
    'payments',
    'invoice_line_items',
    'invoices',
    'customers',
    'account_balances',
    'journal_line_items',
    'journal_entries',
    'chart_of_accounts',
    'role_permissions',
    'user_roles',
    'permissions',
    'roles',
    'users',
  ];

  for (const table of tables) {
    if (await knex.schema.hasTable(table)) {
      await knex.schema.dropTable(table);
    }
  }
}

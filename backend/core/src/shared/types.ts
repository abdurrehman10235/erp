/**
 * Shared Domain Types
 * Used across all modules
 */

export type UUID = string & { readonly __brand: 'UUID' };

export interface RequestContext {
  tenantId: string;
  userId: string;
  roles: string[];
  permissions: string[];
  correlationId: string;
}

// Identity/Auth
export interface User {
  id: UUID;
  tenantId: string;
  email: string;
  name: string;
  passwordHash: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface Role {
  id: UUID;
  tenantId: string;
  name: string;
  description: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface Permission {
  id: UUID;
  tenantId: string;
  name: string;
  description: string;
  createdAt: Date;
  updatedAt: Date;
}

// Accounting
export interface ChartOfAccount {
  id: UUID;
  tenantId: string;
  accountNumber: string;
  accountName: string;
  accountType: 'asset' | 'liability' | 'equity' | 'income' | 'expense';
  normalBalance: 'debit' | 'credit';
  isActive: boolean;
  createdAt: Date;
}

export interface JournalEntry {
  id: UUID;
  tenantId: string;
  entryDate: Date;
  description: string;
  status: 'draft' | 'posted' | 'reversed';
  totalDebit: number;
  totalCredit: number;
  createdBy: UUID;
  createdAt: Date;
  postedAt?: Date;
  postedBy?: UUID;
}

export interface JournalLineItem {
  id: UUID;
  journalEntryId: UUID;
  chartOfAccountId: UUID;
  debit: number;
  credit: number;
  description?: string;
}

// Sales
export interface Customer {
  id: UUID;
  tenantId: string;
  name: string;
  email: string;
  phone: string;
  status: 'active' | 'inactive';
  createdAt: Date;
}

export interface Invoice {
  id: UUID;
  tenantId: string;
  customerId: UUID;
  invoiceNumber: string;
  invoiceDate: Date;
  dueDate: Date;
  subtotal: number;
  tax: number;
  total: number;
  status: 'draft' | 'sent' | 'paid' | 'overdue' | 'cancelled';
  createdAt: Date;
}

export interface InvoiceLineItem {
  id: UUID;
  invoiceId: UUID;
  description: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
}

// Inventory
export interface Product {
  id: UUID;
  tenantId: string;
  sku: string;
  name: string;
  unitPrice: number;
  costPerUnit: number;
  status: 'active' | 'discontinued';
  createdAt: Date;
}

export interface StockLevel {
  id: UUID;
  tenantId: string;
  productId: UUID;
  warehouseId: string;
  quantity: number;
  reservedQuantity: number;
  lastUpdated: Date;
}

export interface StockMovement {
  id: UUID;
  tenantId: string;
  productId: UUID;
  warehouseId: string;
  movementType: 'in' | 'out' | 'adjustment' | 'transfer';
  quantity: number;
  reference: { type: string; id: string };
  createdAt: Date;
}

// HR
export interface Employee {
  id: UUID;
  tenantId: string;
  firstName: string;
  lastName: string;
  email: string;
  employeeNumber: string;
  status: 'active' | 'inactive';
  startDate: Date;
  endDate?: Date;
  createdAt: Date;
}

// Domain Events
export interface DomainEvent {
  eventId: UUID;
  eventType: string;
  aggregateId: UUID;
  aggregateType: string;
  tenantId: string;
  payload: any;
  timestamp: Date;
  version: number;
  userId?: UUID;
  correlationId?: UUID;
}

export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
  };
  timestamp: Date;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
}

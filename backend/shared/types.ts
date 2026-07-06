/**
 * Shared Domain Types and Interfaces
 * Used across all services
 */

export type UUID = string & { readonly __brand: 'UUID' };

export interface ITenant {
  id: UUID;
  name: string;
  slug: string;
  status: 'active' | 'inactive' | 'suspended';
  subscriptionPlan: 'starter' | 'professional' | 'enterprise';
  createdAt: Date;
  updatedAt: Date;
  metadata?: Record<string, any>;
}

export interface IUser {
  id: UUID;
  tenantId: UUID;
  email: string;
  firstName: string;
  lastName: string;
  roles: string[];
  status: 'active' | 'inactive' | 'pending_verification';
  createdAt: Date;
  updatedAt: Date;
}

export interface IPermission {
  id: UUID;
  name: string;
  description: string;
  resource: string;
  action: string;
}

export interface IRole {
  id: UUID;
  tenantId: UUID;
  name: string;
  description: string;
  permissions: UUID[];
  isSystemRole: boolean;
}

export interface DomainEvent {
  eventId: UUID;
  eventType: string;
  aggregateId: UUID;
  aggregateType: string;
  tenantId: UUID;
  payload: any;
  timestamp: Date;
  version: number;
  userId?: UUID;
  correlationId?: UUID;
  causationId?: UUID;
}

export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
    details?: any;
  };
  timestamp: Date;
  requestId: string;
}

export interface PaginationParams {
  page: number;
  limit: number;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

// Financial entities
export interface IChartOfAccount {
  id: UUID;
  tenantId: UUID;
  accountNumber: string;
  accountName: string;
  accountType: 'asset' | 'liability' | 'equity' | 'income' | 'expense';
  normalBalance: 'debit' | 'credit';
  description: string;
  isActive: boolean;
  createdAt: Date;
}

export interface IJournalEntry {
  id: UUID;
  tenantId: UUID;
  entryDate: Date;
  description: string;
  lineItems: IJournalLineItem[];
  totalDebit: number;
  totalCredit: number;
  status: 'draft' | 'posted' | 'reversed';
  createdBy: UUID;
  createdAt: Date;
  // Immutable after posting
  readonly postedAt?: Date;
  readonly postedBy?: UUID;
}

export interface IJournalLineItem {
  id: UUID;
  journalEntryId: UUID;
  chartOfAccountId: UUID;
  debit: number;
  credit: number;
  description?: string;
}

// Inventory entities
export interface IProduct {
  id: UUID;
  tenantId: UUID;
  sku: string;
  name: string;
  description: string;
  unitPrice: number;
  costPerUnit: number;
  category: string;
  status: 'active' | 'discontinued';
  createdAt: Date;
}

export interface IWarehouse {
  id: UUID;
  tenantId: UUID;
  name: string;
  location: string;
  isActive: boolean;
}

export interface IStockLevel {
  id: UUID;
  warehouseId: UUID;
  productId: UUID;
  quantity: number;
  reservedQuantity: number;
  reorderPoint: number;
  lastUpdated: Date;
}

// Sales entities
export interface ICustomer {
  id: UUID;
  tenantId: UUID;
  name: string;
  email: string;
  phone: string;
  billingAddress: IAddress;
  shippingAddress: IAddress;
  status: 'active' | 'inactive' | 'prospect';
  createdAt: Date;
}

export interface IInvoice {
  id: UUID;
  tenantId: UUID;
  customerId: UUID;
  invoiceNumber: string;
  invoiceDate: Date;
  dueDate: Date;
  lineItems: IInvoiceLineItem[];
  subtotal: number;
  tax: number;
  total: number;
  status: 'draft' | 'sent' | 'paid' | 'overdue' | 'cancelled';
  createdAt: Date;
}

export interface IInvoiceLineItem {
  id: UUID;
  invoiceId: UUID;
  productId: UUID;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
}

export interface IAddress {
  street1: string;
  street2?: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
}

// HR entities
export interface IEmployee {
  id: UUID;
  tenantId: UUID;
  firstName: string;
  lastName: string;
  email: string;
  employeeNumber: string;
  departmentId: UUID;
  position: string;
  startDate: Date;
  endDate?: Date;
  status: 'active' | 'inactive' | 'on_leave';
  salary: number;
}

export enum LeaveType {
  SICK = 'sick',
  VACATION = 'vacation',
  PERSONAL = 'personal',
  MATERNITY = 'maternity',
  UNPAID = 'unpaid',
}

export interface ILeaveRequest {
  id: UUID;
  tenantId: UUID;
  employeeId: UUID;
  leaveType: LeaveType;
  startDate: Date;
  endDate: Date;
  totalDays: number;
  reason: string;
  status: 'pending' | 'approved' | 'rejected';
  createdAt: Date;
}

export interface RequestContext {
  tenantId: UUID;
  userId: UUID;
  roles: string[];
  permissions: string[];
  correlationId: UUID;
  timestamp: Date;
}

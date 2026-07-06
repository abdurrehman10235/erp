export { client, default } from './client';

// Auth
export { login, logout, getStoredToken, getStoredUser } from './auth';
export type { LoginRequest, User, LoginResponse } from './auth';

// Invoices
export {
  getInvoices,
  getInvoice,
  createInvoice,
  payInvoice,
  getCustomers,
  createCustomer,
} from './invoices';
export type { Invoice, InvoiceLineItem, CreateInvoiceRequest, PaymentRequest } from './invoices';

// Accounting
export { getTrialBalance, getRevenueReport, getCashBalance, getTotalRevenue } from './accounting';
export type { TrialBalanceAccount, RevenueData } from './accounting';

// Inventory
export { getProducts, getStockLevels, createProduct } from './inventory';
export type { Product, StockLevel } from './inventory';

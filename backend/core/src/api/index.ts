/**
 * Main API Router
 * Integrates all module routes
 */

import express, { Router } from 'express';
import { createAuthMiddleware, tenantMiddleware, requirePermission } from '../shared/middleware/auth';
import { createRateLimiter } from '../shared/middleware/rate-limit';
import { EventBus } from '../shared/events/event-bus';
import { Queue } from '../shared/events/queue';

// Module services
import AccountingService, { createAccountingRoutes } from '../modules/accounting';
import InventoryService, { createInventoryRoutes } from '../modules/inventory';
import SalesService, { createSalesRoutes } from '../modules/sales';
import IdentityService, { createIdentityRoutes } from '../modules/identity';
import ProcurementService, { createProcurementRoutes } from '../modules/procurement';
import HRService, { createHRRoutes } from '../modules/hr';
import AnalyticsService, { createAnalyticsRoutes } from '../modules/analytics';

export function createApiRouter(
  jwtSecret: string,
  eventBus: EventBus,
  queue: Queue,
): Router {
  const router = express.Router();

  // Initialize services
  const accountingService = new AccountingService(eventBus);
  const inventoryService = new InventoryService(eventBus);
  const salesService = new SalesService(eventBus, queue);
  const identityService = new IdentityService(jwtSecret);
  const procurementService = new ProcurementService(eventBus);
  const hrService = new HRService();
  const analyticsService = new AnalyticsService();

  // Health check (no auth required)
  router.get('/health', (req, res) => {
    res.json({ status: 'ok', timestamp: new Date() });
  });

  // IDENTITY ROUTES (no auth required for login/register, but rate limited)
  const authLimiter = createRateLimiter({ windowMs: 15 * 60 * 1000, max: 10 });
  const identityRoutes = createIdentityRoutes(identityService);
  router.post('/identity/register', authLimiter, identityRoutes.register);
  router.post('/identity/login', authLimiter, identityRoutes.login);

  // All routes below require authentication
  router.use(createAuthMiddleware(jwtSecret));
  router.use(tenantMiddleware);

  // IDENTITY ROUTES (authenticated)
  router.post('/identity/users', requirePermission('create:user'), identityRoutes.createUser);
  router.post('/identity/roles', identityRoutes.createRole);
  router.post('/identity/users/:userId/roles/:roleId', identityRoutes.assignRole);

  // ACCOUNTING ROUTES
  const accountingRoutes = createAccountingRoutes(accountingService);
  router.post('/accounting/entries', requirePermission('create:journal_entry'), accountingRoutes.postEntry);
  router.get('/accounting/ledger/:accountId', accountingRoutes.getLedger);
  router.get('/accounting/trial-balance', accountingRoutes.getTrialBalance);

  // SALES ROUTES
  const salesRoutes = createSalesRoutes(salesService);
  router.post('/sales/customers', requirePermission('create:customer'), salesRoutes.createCustomer);
  router.post('/sales/invoices', requirePermission('create:invoice'), salesRoutes.createInvoice);
  router.post('/sales/invoices/:id/payment', requirePermission('record:payment'), salesRoutes.recordPayment);
  router.get('/sales/invoices/:id', salesRoutes.getInvoice);

  // INVENTORY ROUTES
  const inventoryRoutes = createInventoryRoutes(inventoryService);
  router.get('/inventory/stock/:productId', inventoryRoutes.getStock);
  router.post('/inventory/movements', requirePermission('record:stock_movement'), inventoryRoutes.recordMovement);
  router.get('/inventory/low-stock', inventoryRoutes.getLowStock);

  // PROCUREMENT ROUTES
  const procurementRoutes = createProcurementRoutes(procurementService);
  router.post('/procurement/vendors', requirePermission('create:vendor'), procurementRoutes.createVendor);
  router.post('/procurement/purchase-orders', requirePermission('create:purchase_order'), procurementRoutes.createPO);
  router.post('/procurement/purchase-orders/:id/receive', requirePermission('receive:purchase_order'), procurementRoutes.receivePO);

  // HR ROUTES
  const hrRoutes = createHRRoutes(hrService);
  router.post('/hr/employees', requirePermission('create:employee'), hrRoutes.createEmployee);
  router.post('/hr/leave', requirePermission('request:leave'), hrRoutes.requestLeave);
  router.post('/hr/attendance', requirePermission('record:attendance'), hrRoutes.recordAttendance);
  router.post('/hr/payroll/calculate', requirePermission('calculate:payroll'), hrRoutes.calculatePayroll);

  // ANALYTICS ROUTES (read-only)
  const analyticsRoutes = createAnalyticsRoutes(analyticsService);
  router.get('/analytics/revenue', analyticsRoutes.getRevenue);
  router.get('/analytics/expenses', analyticsRoutes.getExpenses);
  router.get('/analytics/sales-summary', analyticsRoutes.getSalesSummary);
  router.get('/analytics/inventory', analyticsRoutes.getInventory);
  router.get('/analytics/cash-flow', analyticsRoutes.getCashFlow);

  return router;
}

export default createApiRouter;

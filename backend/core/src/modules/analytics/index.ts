/**
 * Analytics Module
 * Reports, dashboards, KPIs
 */

import { Request, Response } from 'express';
import { getDB } from '../../shared/database';

export class AnalyticsService {
  /**
   * Get revenue report
   */
  async getRevenueReport(tenantId: string, startDate: Date, endDate: Date): Promise<any> {
    const db = getDB();

    const result = await db.raw(
      `
      SELECT 
        DATE(je.entry_date) as date,
        SUM(jli.credit) as revenue
      FROM journal_entries je
      JOIN journal_line_items jli ON je.id = jli.journal_entry_id
      JOIN chart_of_accounts coa ON jli.chart_of_account_id = coa.id
      WHERE je.tenant_id = ? 
        AND coa.account_type = 'income'
        AND je.entry_date BETWEEN ? AND ?
        AND je.status = 'posted'
      GROUP BY DATE(je.entry_date)
      ORDER BY DATE(je.entry_date)
    `,
      [tenantId, startDate, endDate],
    );

    return result.rows || [];
  }

  /**
   * Get expense report
   */
  async getExpenseReport(tenantId: string, startDate: Date, endDate: Date): Promise<any> {
    const db = getDB();

    const result = await db.raw(
      `
      SELECT 
        DATE(je.entry_date) as date,
        coa.account_name,
        SUM(jli.debit) as amount
      FROM journal_entries je
      JOIN journal_line_items jli ON je.id = jli.journal_entry_id
      JOIN chart_of_accounts coa ON jli.chart_of_account_id = coa.id
      WHERE je.tenant_id = ? 
        AND coa.account_type = 'expense'
        AND je.entry_date BETWEEN ? AND ?
        AND je.status = 'posted'
      GROUP BY DATE(je.entry_date), coa.account_name
      ORDER BY DATE(je.entry_date)
    `,
      [tenantId, startDate, endDate],
    );

    return result.rows || [];
  }

  /**
   * Get sales summary
   */
  async getSalesSummary(tenantId: string, month: Date): Promise<any> {
    const db = getDB();
    const startDate = new Date(month.getFullYear(), month.getMonth(), 1);
    const endDate = new Date(month.getFullYear(), month.getMonth() + 1, 0);

    const result = await db('invoices')
      .where({ tenant_id: tenantId })
      .whereBetween('invoice_date', [startDate, endDate])
      .select(db.raw('COUNT(*) as count'), db.raw('SUM(total) as total'));

    return result[0];
  }

  /**
   * Get inventory summary
   */
  async getInventorySummary(tenantId: string): Promise<any> {
    const db = getDB();

    return db('stock_levels')
      .where({ tenant_id: tenantId })
      .select(
        'warehouse_id',
        db.raw('COUNT(*) as "productCount"'),
        db.raw('SUM(quantity) as "totalQuantity"'),
      )
      .groupBy('warehouse_id');
  }

  /**
   * Get cash flow
   */
  async getCashFlow(tenantId: string, month: Date): Promise<any> {
    const db = getDB();
    const startDate = new Date(month.getFullYear(), month.getMonth(), 1);
    const endDate = new Date(month.getFullYear(), month.getMonth() + 1, 0);

    // Cash in (from payments)
    const inflows = await db('payments')
      .where({ tenant_id: tenantId })
      .whereBetween('payment_date', [startDate, endDate])
      .sum('amount as total')
      .first() as any;

    // Cash out (payroll)
    const outflows = await db('payroll')
      .where({ tenant_id: tenantId })
      .whereBetween('month', [startDate, endDate])
      .sum('net_salary as total')
      .first() as any;

    // pg returns SUM() as a string
    const totalIn = Number(inflows?.total) || 0;
    const totalOut = Number(outflows?.total) || 0;

    return {
      inflows: totalIn,
      outflows: totalOut,
      netCashFlow: totalIn - totalOut,
    };
  }
}

// API Routes
export function createAnalyticsRoutes(analyticsService: AnalyticsService) {
  return {
    // GET /analytics/revenue
    getRevenue: async (req: Request, res: Response) => {
      const { startDate, endDate } = req.query;
      const report = await analyticsService.getRevenueReport(
        req.context!.tenantId,
        new Date(startDate as string),
        new Date(endDate as string),
      );
      res.json({ success: true, data: report });
    },

    // GET /analytics/expenses
    getExpenses: async (req: Request, res: Response) => {
      const { startDate, endDate } = req.query;
      const report = await analyticsService.getExpenseReport(
        req.context!.tenantId,
        new Date(startDate as string),
        new Date(endDate as string),
      );
      res.json({ success: true, data: report });
    },

    // GET /analytics/sales-summary
    getSalesSummary: async (req: Request, res: Response) => {
      const { month } = req.query;
      const summary = await analyticsService.getSalesSummary(
        req.context!.tenantId,
        new Date(month as string),
      );
      res.json({ success: true, data: summary });
    },

    // GET /analytics/inventory
    getInventory: async (req: Request, res: Response) => {
      const summary = await analyticsService.getInventorySummary(req.context!.tenantId);
      res.json({ success: true, data: summary });
    },

    // GET /analytics/cash-flow
    getCashFlow: async (req: Request, res: Response) => {
      const { month } = req.query;
      const cashFlow = await analyticsService.getCashFlow(
        req.context!.tenantId,
        new Date(month as string),
      );
      res.json({ success: true, data: cashFlow });
    },
  };
}

export default AnalyticsService;

/**
 * Sales Module
 * Customers, invoices, payments
 */

import { Request, Response } from 'express';
import { getDB } from '../../shared/database';
import { EventBus } from '../../shared/events/event-bus';
import { Queue } from '../../shared/events/queue';
import { Customer, Invoice, InvoiceLineItem } from '../../shared/types';
import { round2, sumMoney } from '../../shared/money';
import { v4 as uuid } from 'uuid';

export class SalesService {
  constructor(
    private eventBus: EventBus,
    private queue: Queue,
  ) {}

  /**
   * Create customer
   */
  async createCustomer(
    tenantId: string,
    name: string,
    email: string,
    phone: string,
  ): Promise<Customer> {
    const db = getDB();
    const id = uuid();

    const customer: Customer = {
      id: id as any,
      tenantId,
      name,
      email,
      phone,
      status: 'active',
      createdAt: new Date(),
    };

    await db('customers').insert({
      id,
      tenant_id: tenantId,
      name,
      email,
      phone,
      status: 'active',
      created_at: new Date(),
    });
    return customer;
  }

  /**
   * Create invoice
   * End-to-end: Invoice → Stock Reservation → Journal Entry
   */
  async createInvoice(
    tenantId: string,
    customerId: string,
    invoiceDate: Date,
    dueDate: Date,
    lineItems: Array<{ description: string; quantity: number; unitPrice: number; productId?: string; warehouseId?: string }>,
    userId: string,
  ): Promise<Invoice> {
    const db = getDB();
    const invoiceId = uuid();

    const trx = await db.transaction();

    try {
      // Calculate totals in cents-exact arithmetic
      const subtotal = sumMoney(lineItems.map((item) => round2(item.quantity * item.unitPrice)));
      const tax = round2(subtotal * 0.1); // 10% tax
      const total = sumMoney([subtotal, tax]);
      const invoiceNumber = `INV-${Date.now()}`;

      // Create invoice
      const invoice: Invoice = {
        id: invoiceId as any,
        tenantId,
        customerId: customerId as any,
        invoiceNumber,
        invoiceDate,
        dueDate,
        subtotal,
        tax,
        total,
        status: 'draft',
        createdAt: new Date(),
      };

      await trx('invoices').insert({
        id: invoiceId,
        tenant_id: tenantId,
        customer_id: customerId,
        invoice_number: invoiceNumber,
        invoice_date: invoiceDate,
        due_date: dueDate,
        subtotal,
        tax,
        total,
        status: 'draft',
        created_at: new Date(),
      });

      // Create line items & reserve stock
      for (const item of lineItems) {
        const lineItemId = uuid();

        const lineItem: InvoiceLineItem = {
          id: lineItemId as any,
          invoiceId: invoiceId as any,
          description: item.description,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          lineTotal: item.quantity * item.unitPrice,
        };

        await trx('invoice_line_items').insert({
          id: lineItemId,
          invoice_id: invoiceId,
          description: item.description,
          quantity: item.quantity,
          unit_price: item.unitPrice,
          line_total: round2(item.quantity * item.unitPrice),
        });

        // Reserve stock if product linked
        if (item.productId && item.warehouseId) {
          await trx('stock_levels')
            .where({ tenant_id: tenantId, product_id: item.productId, warehouse_id: item.warehouseId })
            .update({
              reserved_quantity: trx.raw('reserved_quantity + ?', [item.quantity]),
            });
        }
      }

      await trx.commit();

      // Emit invoice created event
      await this.eventBus.emit('invoice.created', invoice, tenantId, userId);

      // Queue async job: Create journal entry for invoice (Accounts Receivable)
      await this.queue.enqueue('create_invoice_journal_entry', {
        invoiceId: invoiceId,
        tenantId,
        customerId,
        amount: total,
        userId,
      });

      return invoice;
    } catch (error) {
      await trx.rollback();
      throw error;
    }
  }

  /**
   * Record payment against invoice
   */
  async recordPayment(
    tenantId: string,
    invoiceId: string,
    amount: number,
    paymentMethod: string,
    userId: string,
  ): Promise<void> {
    const db = getDB();

    // Update invoice status
    await db('invoices')
      .where({ tenant_id: tenantId, id: invoiceId })
      .update({
        status: 'paid',
        updated_at: new Date(),
      });

    // Create payment record
    await db('payments').insert({
      id: uuid(),
      tenant_id: tenantId,
      invoice_id: invoiceId,
      amount,
      payment_method: paymentMethod,
      payment_date: new Date(),
      created_at: new Date(),
    });

    // Emit payment event
    await this.eventBus.emit('invoice.paid', { invoiceId, amount }, tenantId, userId);

    // Queue: Create journal entry for payment
    await this.queue.enqueue('create_payment_journal_entry', {
      invoiceId,
      tenantId,
      amount,
      userId,
    });
  }

  /**
   * Get invoice with details
   */
  async getInvoice(tenantId: string, invoiceId: string): Promise<any> {
    const db = getDB();
    const invoice = await db('invoices')
      .where({ tenant_id: tenantId, id: invoiceId })
      .first();

    if (!invoice) return null;

    const lineItems = await db('invoice_line_items')
      .where({ invoice_id: invoiceId })
      .select();

    return { ...invoice, lineItems };
  }
}

// API Routes
export function createSalesRoutes(salesService: SalesService) {
  return {
    // POST /sales/customers
    createCustomer: async (req: Request, res: Response) => {
      const { name, email, phone } = req.body;
      const customer = await salesService.createCustomer(
        req.context!.tenantId,
        name,
        email,
        phone,
      );
      res.json({ success: true, data: customer });
    },

    // POST /sales/invoices
    createInvoice: async (req: Request, res: Response) => {
      try {
        const { customerId, invoiceDate, dueDate, lineItems } = req.body;
        const invoice = await salesService.createInvoice(
          req.context!.tenantId,
          customerId,
          new Date(invoiceDate),
          new Date(dueDate),
          lineItems,
          req.context!.userId,
        );
        res.json({ success: true, data: invoice });
      } catch (error: any) {
        res.status(400).json({ success: false, error: error.message });
      }
    },

    // POST /sales/invoices/:id/payment
    recordPayment: async (req: Request, res: Response) => {
      const { amount, paymentMethod } = req.body;
      await salesService.recordPayment(
        req.context!.tenantId,
        req.params.id,
        amount,
        paymentMethod,
        req.context!.userId,
      );
      res.json({ success: true, message: 'Payment recorded' });
    },

    // GET /sales/invoices/:id
    getInvoice: async (req: Request, res: Response) => {
      const invoice = await salesService.getInvoice(req.context!.tenantId, req.params.id);
      res.json({ success: true, data: invoice });
    },
  };
}

export default SalesService;

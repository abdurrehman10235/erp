/**
 * Procurement Module
 * Vendors, purchase orders, receiving
 */

import { Request, Response } from 'express';
import { getDB } from '../../shared/database';
import { EventBus } from '../../shared/events/event-bus';
import { round2, sumMoney } from '../../shared/money';
import { v4 as uuid } from 'uuid';

export class ProcurementService {
  constructor(private eventBus: EventBus) {}

  /**
   * Create vendor
   */
  async createVendor(
    tenantId: string,
    name: string,
    contactPerson: string,
    email: string,
    terms: string,
  ): Promise<any> {
    const db = getDB();
    const id = uuid();

    const vendor = {
      id,
      tenantId,
      name,
      contactPerson,
      email,
      terms,
      isActive: true,
      createdAt: new Date(),
    };

    await db('vendors').insert({
      id,
      tenant_id: tenantId,
      name,
      contact_person: contactPerson,
      email,
      terms,
      is_active: true,
      created_at: new Date(),
    });
    return vendor;
  }

  /**
   * Create purchase order
   */
  async createPurchaseOrder(
    tenantId: string,
    vendorId: string,
    items: Array<{ productId: string; quantity: number; unitPrice: number }>,
    userId: string,
  ): Promise<any> {
    const db = getDB();
    const poId = uuid();

    const trx = await db.transaction();

    try {
      // Calculate total in cents-exact arithmetic
      const total = sumMoney(items.map((item) => round2(item.quantity * item.unitPrice)));
      const poNumber = `PO-${Date.now()}`;

      const po = {
        id: poId,
        tenantId,
        vendorId,
        poNumber,
        total,
        status: 'draft',
        createdBy: userId,
        createdAt: new Date(),
      };

      await trx('purchase_orders').insert({
        id: poId,
        tenant_id: tenantId,
        vendor_id: vendorId,
        po_number: poNumber,
        total,
        status: 'draft',
        created_by: userId,
        created_at: new Date(),
      });

      // Add line items
      for (const item of items) {
        await trx('po_line_items').insert({
          id: uuid(),
          purchase_order_id: poId,
          product_id: item.productId,
          quantity: item.quantity,
          unit_price: item.unitPrice,
          line_total: round2(item.quantity * item.unitPrice),
        });
      }

      await trx.commit();

      // Emit event
      await this.eventBus.emit('purchase_order.created', po, tenantId, userId);

      return po;
    } catch (error) {
      await trx.rollback();
      throw error;
    }
  }

  /**
   * Receive purchase order items
   */
  async receivePurchaseOrder(
    tenantId: string,
    poId: string,
    warehouseId: string,
    userId: string,
  ): Promise<void> {
    const db = getDB();

    const trx = await db.transaction();

    try {
      // Get PO items
      const poItems = await trx('po_line_items')
        .where({ purchase_order_id: poId })
        .select();

      // Create stock movements (DB rows come back snake_case)
      for (const item of poItems) {
        await trx('stock_movements').insert({
          id: uuid(),
          tenant_id: tenantId,
          product_id: item.product_id,
          warehouse_id: warehouseId,
          movement_type: 'in',
          quantity: item.quantity,
          reference: { type: 'PO', id: poId },
          created_at: new Date(),
        });

        // Update stock level
        const existing = await trx('stock_levels')
          .where({ tenant_id: tenantId, product_id: item.product_id, warehouse_id: warehouseId })
          .first();

        if (existing) {
          await trx('stock_levels')
            .where({ tenant_id: tenantId, product_id: item.product_id, warehouse_id: warehouseId })
            .increment('quantity', item.quantity);
        } else {
          await trx('stock_levels').insert({
            id: uuid(),
            tenant_id: tenantId,
            product_id: item.product_id,
            warehouse_id: warehouseId,
            quantity: item.quantity,
            reserved_quantity: 0,
            last_updated: new Date(),
          });
        }
      }

      // Update PO status
      await trx('purchase_orders')
        .where({ tenant_id: tenantId, id: poId })
        .update({ status: 'received' });

      await trx.commit();

      // Emit event
      await this.eventBus.emit('purchase_order.received', { poId }, tenantId, userId);
    } catch (error) {
      await trx.rollback();
      throw error;
    }
  }
}

// API Routes
export function createProcurementRoutes(procurementService: ProcurementService) {
  return {
    // POST /procurement/vendors
    createVendor: async (req: Request, res: Response) => {
      const { name, contactPerson, email, terms } = req.body;
      const vendor = await procurementService.createVendor(
        req.context!.tenantId,
        name,
        contactPerson,
        email,
        terms,
      );
      res.json({ success: true, data: vendor });
    },

    // POST /procurement/purchase-orders
    createPO: async (req: Request, res: Response) => {
      const { vendorId, items } = req.body;
      const po = await procurementService.createPurchaseOrder(
        req.context!.tenantId,
        vendorId,
        items,
        req.context!.userId,
      );
      res.json({ success: true, data: po });
    },

    // POST /procurement/purchase-orders/:id/receive
    receivePO: async (req: Request, res: Response) => {
      const { warehouseId } = req.body;
      await procurementService.receivePurchaseOrder(
        req.context!.tenantId,
        req.params.id,
        warehouseId,
        req.context!.userId,
      );
      res.json({ success: true, message: 'PO received' });
    },
  };
}

export default ProcurementService;

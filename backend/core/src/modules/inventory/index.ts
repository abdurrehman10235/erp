/**
 * Inventory Module
 * Stock tracking, reservations, FIFO costing
 */

import { Request, Response } from 'express';
import { getDB } from '../../shared/database';
import { EventBus } from '../../shared/events/event-bus';
import { StockLevel, StockMovement } from '../../shared/types';
import { v4 as uuid } from 'uuid';

export class InventoryService {
  constructor(private eventBus: EventBus) {}

  /**
   * Get current stock level
   */
  async getStockLevel(tenantId: string, productId: string, warehouseId: string): Promise<StockLevel | null> {
    const db = getDB();
    return db('stock_levels')
      .where({ tenant_id: tenantId, product_id: productId, warehouse_id: warehouseId })
      .first();
  }

  /**
   * Record stock movement (in, out, transfer, adjustment)
   */
  async recordMovement(
    tenantId: string,
    productId: string,
    warehouseId: string,
    movementType: 'in' | 'out' | 'adjustment' | 'transfer',
    quantity: number,
    reference: { type: string; id: string },
    userId: string,
  ): Promise<StockMovement> {
    const db = getDB();
    const id = uuid();

    const trx = await db.transaction();

    try {
      // Create movement record
      const movement: StockMovement = {
        id: id as any,
        tenantId,
        productId: productId as any,
        warehouseId,
        movementType,
        quantity,
        reference,
        createdAt: new Date(),
      };

      await trx('stock_movements').insert({
        id,
        tenant_id: tenantId,
        product_id: productId,
        warehouse_id: warehouseId,
        movement_type: movementType,
        quantity,
        reference,
        created_at: new Date(),
      });

      // Update stock level
      let stockLevel = await trx('stock_levels')
        .where({ tenant_id: tenantId, product_id: productId, warehouse_id: warehouseId })
        .first();

      if (!stockLevel) {
        stockLevel = {
          id: uuid(),
          tenantId,
          productId,
          warehouseId,
          quantity: 0,
          reservedQuantity: 0,
          lastUpdated: new Date(),
        };
        await trx('stock_levels').insert({
          id: uuid(),
          tenant_id: tenantId,
          product_id: productId,
          warehouse_id: warehouseId,
          quantity: 0,
          reserved_quantity: 0,
          last_updated: new Date(),
        });
      }

      // Apply movement (only for in/out, not transfer which moves between warehouses)
      if (movementType !== 'transfer') {
        const factor = ['in', 'adjustment'].includes(movementType) ? 1 : -1;
        await trx('stock_levels')
          .where({ tenant_id: tenantId, product_id: productId, warehouse_id: warehouseId })
          .update({
            quantity: trx.raw(`quantity + ?`, [quantity * factor]),
            last_updated: new Date(),
          });
      }

      await trx.commit();

      // Emit after commit so subscribers see the updated stock level
      // (and no event fires for a rolled-back movement)
      await this.eventBus.emit(
        `stock.${movementType}`,
        { ...movement, product: productId },
        tenantId,
        userId,
      );

      return movement;
    } catch (error) {
      await trx.rollback();
      throw error;
    }
  }

  /**
   * Reserve stock for order
   */
  async reserveStock(
    tenantId: string,
    productId: string,
    warehouseId: string,
    quantity: number,
  ): Promise<boolean> {
    const db = getDB();
    const stock = (await this.getStockLevel(tenantId, productId, warehouseId)) as any;

    // DB rows come back snake_case
    if (!stock || stock.quantity - stock.reserved_quantity < quantity) {
      return false; // Insufficient stock
    }

    await db('stock_levels')
      .where({ tenant_id: tenantId, product_id: productId, warehouse_id: warehouseId })
      .update({
        reserved_quantity: db.raw('reserved_quantity + ?', [quantity]),
      });

    return true;
  }

  /**
   * Release stock reservation
   */
  async releaseReservation(
    tenantId: string,
    productId: string,
    warehouseId: string,
    quantity: number,
  ): Promise<void> {
    const db = getDB();
    await db('stock_levels')
      .where({ tenant_id: tenantId, product_id: productId, warehouse_id: warehouseId })
      .update({
        reserved_quantity: db.raw('reserved_quantity - ?', [quantity]),
      });
  }

  /**
   * Check if stock is low (below reorder point)
   */
  async getLowStockWarnings(tenantId: string): Promise<any[]> {
    const db = getDB();
    return db('stock_levels')
      .where({ tenant_id: tenantId })
      .whereRaw('quantity < reorder_point')
      .select();
  }
}

// API Routes
export function createInventoryRoutes(inventoryService: InventoryService) {
  return {
    // GET /inventory/stock/:productId
    getStock: async (req: Request, res: Response) => {
      const stock = await inventoryService.getStockLevel(
        req.context!.tenantId,
        req.params.productId,
        req.query.warehouseId as string,
      );
      res.json({ success: true, data: stock });
    },

    // POST /inventory/movements
    recordMovement: async (req: Request, res: Response) => {
      const { productId, warehouseId, movementType, quantity, reference } = req.body;
      const movement = await inventoryService.recordMovement(
        req.context!.tenantId,
        productId,
        warehouseId,
        movementType,
        quantity,
        reference,
        req.context!.userId,
      );
      res.json({ success: true, data: movement });
    },

    // GET /inventory/low-stock
    getLowStock: async (req: Request, res: Response) => {
      const warnings = await inventoryService.getLowStockWarnings(req.context!.tenantId);
      res.json({ success: true, data: warnings });
    },
  };
}

export default InventoryService;

/**
 * Inventory Route Handler
 * 
 * Provides REST API for inventory queries
 */

import { Router, Request, Response } from 'express';
import { asyncHandler } from '../middleware/errorHandler';
import { authenticateToken } from '../middleware/auth';
import logger from '../utils/logger';
import {
  getLowStockItems,
  getInventoryByProduct,
  getExpiringProducts,
  getWarehouseInventory,
  getAllWarehousesInventory,
  getInventorySummary,
  searchProducts,
  getStockMovements,
  getSupplierInformation,
} from '../services/inventoryService';

const router = Router();

/**
 * GET /api/inventory/summary
 * Get inventory summary
 */
router.get(
  '/summary',
  authenticateToken,
  asyncHandler(async (req: Request, res: Response) => {
    const summary = await getInventorySummary();
    res.json({
      status: 'success',
      data: summary,
    });
  })
);

/**
 * GET /api/inventory/low-stock
 * Get low stock items
 */
router.get(
  '/low-stock',
  authenticateToken,
  asyncHandler(async (req: Request, res: Response) => {
    const threshold = parseInt(req.query.threshold as string) || 50;
    const warehouseId = req.query.warehouseId
      ? parseInt(req.query.warehouseId as string)
      : undefined;

    const items = await getLowStockItems(threshold, warehouseId);

    res.json({
      status: 'success',
      count: items.length,
      data: items,
    });
  })
);

/**
 * GET /api/inventory/expiring
 * Get expiring products
 */
router.get(
  '/expiring',
  authenticateToken,
  asyncHandler(async (req: Request, res: Response) => {
    const days = parseInt(req.query.days as string) || 7;
    const warehouseId = req.query.warehouseId
      ? parseInt(req.query.warehouseId as string)
      : undefined;

    const products = await getExpiringProducts(days, warehouseId);

    res.json({
      status: 'success',
      count: products.length,
      days_threshold: days,
      data: products,
    });
  })
);

/**
 * GET /api/inventory/warehouses
 * Get warehouse inventory
 */
router.get(
  '/warehouses',
  authenticateToken,
  asyncHandler(async (req: Request, res: Response) => {
    const warehouseId = req.query.warehouseId
      ? parseInt(req.query.warehouseId as string)
      : undefined;

    if (warehouseId) {
      const warehouse = await getWarehouseInventory(warehouseId);
      return res.json({
        status: 'success',
        data: warehouse,
      });
    }

    const warehouses = await getAllWarehousesInventory();
    return res.json({
      status: 'success',
      count: warehouses.length,
      data: warehouses,
    });
  })
);

/**
 * GET /api/inventory/products/:productId
 * Get product inventory
 */
router.get(
  '/products/:productId',
  authenticateToken,
  asyncHandler(async (req: Request, res: Response) => {
    const productId = parseInt(req.params.productId);
    const inventory = await getInventoryByProduct(productId);

    return res.json({
      status: 'success',
      count: inventory.length,
      data: inventory,
    });
  })
);

/**
 * GET /api/inventory/search
 * Search products
 */
router.get(
  '/search',
  authenticateToken,
  asyncHandler(async (req: Request, res: Response) => {
    const query = req.query.q as string;
    if (!query) {
      return res.status(400).json({
        status: 'error',
        message: 'Query parameter "q" is required',
      });
    }

    const products = await searchProducts(query);

    return res.json({
      status: 'success',
      count: products.length,
      data: products,
    });
  })
);

/**
 * GET /api/inventory/movements
 * Get stock movements
 */
router.get(
  '/movements',
  authenticateToken,
  asyncHandler(async (req: Request, res: Response) => {
    const productId = req.query.productId
      ? parseInt(req.query.productId as string)
      : undefined;
    const warehouseId = req.query.warehouseId
      ? parseInt(req.query.warehouseId as string)
      : undefined;
    const days = parseInt(req.query.days as string) || 30;

    const movements = await getStockMovements(productId, warehouseId, days);

    res.json({
      status: 'success',
      count: movements.length,
      period_days: days,
      data: movements,
    });
  })
);

/**
 * GET /api/inventory/suppliers
 * Get supplier information
 */
router.get(
  '/suppliers',
  authenticateToken,
  asyncHandler(async (req: Request, res: Response) => {
    const supplierId = req.query.supplierId
      ? parseInt(req.query.supplierId as string)
      : undefined;

    const suppliers = await getSupplierInformation(supplierId);

    res.json({
      status: 'success',
      count: suppliers.length,
      data: suppliers,
    });
  })
);

export default router;

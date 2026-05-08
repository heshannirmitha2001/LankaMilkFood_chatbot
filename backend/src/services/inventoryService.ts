/**
 * Database Retrieval Services
 * 
 * Backend layer for database operations
 * Provides secure data retrieval for AI agent
 */

import { executeQuery, executeQuerySingle } from '../config/database';
import logger from '../utils/logger';
import {
  NotFoundError,
  DatabaseError,
  ValidationError,
} from '../utils/errors';

/**
 * Get low stock items across all warehouses
 */
export async function getLowStockItems(
  threshold: number = 50,
  warehouseId?: number
): Promise<any[]> {
  try {
    // Get products below their reorder point
    let query = `
      SELECT 
        p.id,
        p.name,
        p.sku,
        p.category,
        p.reorder_point,
        w.id as warehouse_id,
        w.name as warehouse_name,
        w.city,
        i.quantity_on_hand,
        i.quantity_reserved,
        (i.quantity_on_hand - i.quantity_reserved) as quantity_available,
        p.reorder_point as reorder_point_threshold,
        (p.reorder_point - i.quantity_on_hand) as shortage_amount,
        s.name as supplier_name
      FROM inventory i
      JOIN products p ON i.product_id = p.id
      JOIN warehouses w ON i.warehouse_id = w.id
      LEFT JOIN suppliers s ON p.supplier_id = s.id
      WHERE i.quantity_on_hand < p.reorder_point
      AND w.is_active = true
    `;

    const params: any[] = [];

    if (warehouseId) {
      query += ` AND w.id = $${params.length + 1}`;
      params.push(warehouseId);
    }

    query += ` ORDER BY shortage_amount DESC, p.name ASC`;

    const results = await executeQuery(query, params);
    logger.info(`Retrieved ${results.length} low stock items`, { results });
    return results;
  } catch (error: any) {
    logger.error('Error retrieving low stock items', error);
    throw new DatabaseError('Failed to retrieve low stock items');
  }
}

/**
 * Get inventory by product
 */
export async function getInventoryByProduct(
  productId: number
): Promise<any[]> {
  try {
    const query = `
      SELECT 
        i.id,
        p.name,
        p.sku,
        p.category,
        w.id as warehouse_id,
        w.name as warehouse_name,
        w.city,
        i.quantity_on_hand,
        i.quantity_reserved,
        (i.quantity_on_hand - i.quantity_reserved) as quantity_available,
        i.last_movement_date,
        p.reorder_point
      FROM inventory i
      JOIN products p ON i.product_id = p.id
      JOIN warehouses w ON i.warehouse_id = w.id
      WHERE p.id = $1
      AND w.is_active = true
      ORDER BY w.name
    `;

    const results = await executeQuery(query, [productId]);
    if (results.length === 0) {
      throw new NotFoundError(`Product ${productId} not found in inventory`);
    }
    return results;
  } catch (error) {
    logger.error('Error retrieving product inventory', error);
    throw new DatabaseError('Failed to retrieve product inventory');
  }
}

/**
 * Get products expiring soon
 */
export async function getExpiringProducts(
  daysUntilExpiry: number = 7,
  warehouseId?: number
): Promise<any[]> {
  try {
    let query = `
      SELECT 
        et.id,
        p.id as product_id,
        p.name,
        p.sku,
        p.category,
        w.id as warehouse_id,
        w.name as warehouse_name,
        w.city,
        et.batch_number,
        et.manufacturing_date,
        et.expiry_date,
        et.quantity,
        CAST(et.expiry_date - CURRENT_DATE AS INTEGER) as days_until_expiry,
        (CURRENT_DATE > et.expiry_date) as is_expired
      FROM expiry_tracking et
      JOIN products p ON et.product_id = p.id
      JOIN warehouses w ON et.warehouse_id = w.id
      WHERE et.expiry_date <= CURRENT_DATE + INTERVAL '1 day' * $1
      AND w.is_active = true
      AND et.is_expired = false
    `;

    const params: any[] = [daysUntilExpiry];

    if (warehouseId) {
      query += ` AND w.id = $2`;
      params.push(warehouseId);
    }

    query += ` ORDER BY et.expiry_date ASC, p.name ASC`;

    const results = await executeQuery(query, params);
    logger.info(`Retrieved ${results.length} expiring products`);
    return results;
  } catch (error) {
    logger.error('Error retrieving expiring products', error);
    throw new DatabaseError('Failed to retrieve expiring products');
  }
}

/**
 * Get already expired products
 */
export async function getExpiredProducts(
  warehouseId?: number
): Promise<any[]> {
  try {
    let query = `
      SELECT 
        et.id,
        p.id as product_id,
        p.name,
        p.sku,
        p.category,
        w.id as warehouse_id,
        w.name as warehouse_name,
        w.city,
        et.batch_number,
        et.manufacturing_date,
        et.expiry_date,
        et.quantity,
        (CURRENT_DATE - et.expiry_date) as days_expired
      FROM expiry_tracking et
      JOIN products p ON et.product_id = p.id
      JOIN warehouses w ON et.warehouse_id = w.id
      WHERE (et.is_expired = true OR et.expiry_date < CURRENT_DATE)
      AND w.is_active = true
    `;

    const params: any[] = [];

    if (warehouseId) {
      query += ` AND w.id = $1`;
      params.push(warehouseId);
    }

    query += ` ORDER BY et.expiry_date ASC, p.name ASC`;

    const results = await executeQuery(query, params);
    logger.info(`Retrieved ${results.length} expired products`);
    return results;
  } catch (error) {
    logger.error('Error retrieving expired products', error);
    throw new DatabaseError('Failed to retrieve expired products');
  }
}

/**
 * Get warehouse inventory summary
 */
export async function getWarehouseInventory(
  warehouseId: number
): Promise<any> {
  try {
    const query = `
      SELECT 
        w.id,
        w.name,
        w.location,
        w.city,
        w.capacity,
        w.manager_name,
        COUNT(DISTINCT i.product_id) as total_product_types,
        SUM(i.quantity_on_hand) as total_quantity,
        SUM(i.quantity_on_hand - i.quantity_reserved) as total_available,
        COUNT(DISTINCT CASE WHEN i.quantity_on_hand < p.reorder_point THEN i.product_id END) as low_stock_count
      FROM warehouses w
      LEFT JOIN inventory i ON w.id = i.warehouse_id
      LEFT JOIN products p ON i.product_id = p.id
      WHERE w.id = $1
      GROUP BY w.id, w.name, w.location, w.city, w.capacity, w.manager_name
    `;

    const result = await executeQuerySingle(query, [warehouseId]);
    if (!result) {
      throw new NotFoundError(`Warehouse ${warehouseId} not found`);
    }
    return result;
  } catch (error) {
    logger.error('Error retrieving warehouse inventory', error);
    throw new DatabaseError('Failed to retrieve warehouse inventory');
  }
}

/**
 * Get all warehouses summary
 */
export async function getAllWarehousesInventory(): Promise<any[]> {
  try {
    const query = `
      SELECT 
        w.id,
        w.name,
        w.location,
        w.city,
        w.capacity,
        (SELECT COUNT(*) FROM inventory WHERE warehouse_id = w.id) as total_product_types,
        (SELECT COALESCE(SUM(quantity_on_hand), 0) FROM inventory WHERE warehouse_id = w.id) as total_quantity
      FROM warehouses w
      WHERE w.is_active = true
      ORDER BY w.name
    `;

    const results = await executeQuery(query);
    logger.info(`Retrieved inventory summary for ${results.length} warehouses`);
    return results;
  } catch (error: any) {
    logger.error('Error retrieving warehouse inventory summary', { error: error.message });
    throw new DatabaseError(
      `Failed to retrieve warehouse inventory summary: ${error.message}`
    );
  }
}

/**
 * Get inventory summary
 */
export async function getInventorySummary(): Promise<any> {
  try {
    // Simpler query to avoid computed column issues
    const query = `
      SELECT 
        (SELECT COUNT(*) FROM products) as total_products,
        (SELECT COUNT(*) FROM warehouses WHERE is_active = true) as total_warehouses,
        (SELECT COALESCE(SUM(quantity_on_hand), 0) FROM inventory) as total_stock_quantity,
        (SELECT COALESCE(SUM(quantity_on_hand - quantity_reserved), 0) FROM inventory) as total_available_quantity
    `;

    const result = await executeQuerySingle(query);
    return result;
  } catch (error: any) {
    logger.error('Error retrieving inventory summary', { error: error.message, code: error.code });
    throw new DatabaseError(`Failed to retrieve inventory summary: ${error.message}`);
  }
}

/**
 * Search products
 */
export async function searchProducts(
  query: string,
  limit: number = 20
): Promise<any[]> {
  try {
    const searchQuery = `
      SELECT 
        p.id,
        p.name,
        p.sku,
        p.category,
        p.unit_of_measure,
        p.reorder_point,
        s.name as supplier_name
      FROM products p
      LEFT JOIN suppliers s ON p.supplier_id = s.id
      WHERE LOWER(p.name) LIKE LOWER($1)
      OR LOWER(p.sku) LIKE LOWER($2)
      OR LOWER(p.category) LIKE LOWER($3)
      LIMIT $4
    `;

    const searchPattern = `%${query}%`;
    const results = await executeQuery(searchQuery, [
      searchPattern,
      searchPattern,
      searchPattern,
      limit,
    ]);
    return results;
  } catch (error) {
    logger.error('Error searching products', error);
    throw new DatabaseError('Failed to search products');
  }
}

/**
 * Get stock movements
 */
export async function getStockMovements(
  productId?: number,
  warehouseId?: number,
  days: number = 30
): Promise<any[]> {
  try {
    let query = `
      SELECT 
        sm.id,
        sm.movement_type,
        sm.quantity,
        sm.reference_number,
        sm.notes,
        p.name as product_name,
        p.sku,
        w.name as warehouse_name,
        w.city,
        u.full_name as created_by_name,
        sm.created_at
      FROM stock_movements sm
      JOIN products p ON sm.product_id = p.id
      JOIN warehouses w ON sm.warehouse_id = w.id
      LEFT JOIN users u ON sm.created_by = u.id
      WHERE sm.created_at >= CURRENT_DATE - INTERVAL '1 day' * $1
    `;

    const params: any[] = [days];
    let paramIndex = 2;

    if (productId) {
      query += ` AND p.id = $${paramIndex}`;
      params.push(productId);
      paramIndex++;
    }

    if (warehouseId) {
      query += ` AND w.id = $${paramIndex}`;
      params.push(warehouseId);
      paramIndex++;
    }

    query += ` ORDER BY sm.created_at DESC LIMIT 100`;

    const results = await executeQuery(query, params);
    return results;
  } catch (error) {
    logger.error('Error retrieving stock movements', error);
    throw new DatabaseError('Failed to retrieve stock movements');
  }
}

/**
 * Get supplier information
 */
export async function getSupplierInformation(
  supplierId?: number
): Promise<any[]> {
  try {
    let query = `
      SELECT 
        s.id,
        s.name,
        s.contact_person,
        s.email,
        s.phone,
        s.city,
        s.country,
        s.payment_terms,
        COUNT(DISTINCT p.id) as products_supplied
      FROM suppliers s
      LEFT JOIN products p ON s.id = p.supplier_id
      WHERE s.is_active = true
    `;

    const params: any[] = [];

    if (supplierId) {
      query += ` AND s.id = $1`;
      params.push(supplierId);
    }

    query += ` GROUP BY s.id, s.name, s.contact_person, s.email, s.phone, s.city, s.country, s.payment_terms
               ORDER BY s.name`;

    const results = await executeQuery(query, params);
    return results;
  } catch (error) {
    logger.error('Error retrieving supplier information', error);
    throw new DatabaseError('Failed to retrieve supplier information');
  }
}

/**
 * Get ALL inventory data in one comprehensive query
 * Fetches everything - LLM decides what to show
 */
export async function getComprehensiveInventory(): Promise<any> {
  try {
    logger.info('Fetching comprehensive inventory data...');

    // 1. Get summary stats
    const summaryQuery = `
      SELECT 
        (SELECT COUNT(*) FROM products) as total_products,
        (SELECT COUNT(*) FROM warehouses) as total_warehouses,
        (SELECT COALESCE(SUM(quantity_on_hand), 0) FROM inventory) as total_stock,
        (SELECT COALESCE(SUM(quantity_on_hand - quantity_reserved), 0) FROM inventory) as total_available
    `;
    const summary = await executeQuerySingle(summaryQuery);

    // 2. Get all products with stock levels
    const productsQuery = `
      SELECT 
        p.id, p.name, p.sku, p.category, p.unit_of_measure, p.reorder_point,
        COALESCE(SUM(i.quantity_on_hand), 0) as total_quantity,
        COALESCE(SUM(i.quantity_on_hand - i.quantity_reserved), 0) as available,
        COUNT(DISTINCT i.warehouse_id) as warehouse_count
      FROM products p
      LEFT JOIN inventory i ON p.id = i.product_id
      GROUP BY p.id, p.name, p.sku, p.category, p.unit_of_measure, p.reorder_point
      ORDER BY p.name
    `;
    const products = await executeQuery(productsQuery);

    // 3. Get low stock items (below reorder point)
    const lowStockQuery = `
      SELECT 
        p.id, p.name, p.sku, p.category,
        p.reorder_point,
        COALESCE(SUM(i.quantity_on_hand), 0) as quantity_on_hand,
        COALESCE(SUM(i.quantity_on_hand - i.quantity_reserved), 0) as available,
        w.name as warehouse_name
      FROM products p
      LEFT JOIN inventory i ON p.id = i.product_id
      LEFT JOIN warehouses w ON i.warehouse_id = w.id
      WHERE i.quantity_on_hand < p.reorder_point
      GROUP BY p.id, p.name, p.sku, p.category, p.reorder_point, w.name
      ORDER BY (p.reorder_point - COALESCE(SUM(i.quantity_on_hand), 0)) DESC
    `;
    const lowStock = await executeQuery(lowStockQuery);

    // 4. Get expiring products (next 30 days)
    const expiringQuery = `
      SELECT 
        p.name, p.sku, p.category,
        et.expiry_date,
        et.batch_number,
        et.quantity,
        w.name as warehouse_name,
        CAST(et.expiry_date - CURRENT_DATE AS INTEGER) as days_until_expiry
      FROM expiry_tracking et
      JOIN products p ON et.product_id = p.id
      JOIN warehouses w ON et.warehouse_id = w.id
      WHERE et.expiry_date <= CURRENT_DATE + INTERVAL '30 days'
        AND et.is_expired = false
      ORDER BY et.expiry_date ASC
    `;
    const expiring = await executeQuery(expiringQuery);

    // 4b. Get expired products
    const expiredQuery = `
      SELECT 
        p.name, p.sku, p.category,
        et.expiry_date,
        et.batch_number,
        et.quantity,
        w.name as warehouse_name,
        (CURRENT_DATE - et.expiry_date) as days_expired
      FROM expiry_tracking et
      JOIN products p ON et.product_id = p.id
      JOIN warehouses w ON et.warehouse_id = w.id
      WHERE (et.is_expired = true OR et.expiry_date < CURRENT_DATE)
      ORDER BY et.expiry_date ASC
    `;
    const expired = await executeQuery(expiredQuery);

    // 5. Get warehouse inventory
    const warehouseQuery = `
      SELECT 
        w.id, w.name, w.location, w.city,
        COUNT(DISTINCT i.product_id) as product_types,
        COALESCE(SUM(i.quantity_on_hand), 0) as total_quantity,
        COALESCE(SUM(i.quantity_on_hand - i.quantity_reserved), 0) as available
      FROM warehouses w
      LEFT JOIN inventory i ON w.id = i.warehouse_id
      GROUP BY w.id, w.name, w.location, w.city
      ORDER BY w.name
    `;
    const warehouses = await executeQuery(warehouseQuery);

    // 6. Get suppliers
    const suppliersQuery = `
      SELECT 
        s.id, s.name, s.contact_person, s.email, s.phone, s.city,
        COUNT(p.id) as products_supplied
      FROM suppliers s
      LEFT JOIN products p ON s.id = p.supplier_id
      GROUP BY s.id, s.name, s.contact_person, s.email, s.phone, s.city
      ORDER BY s.name
    `;
    const suppliers = await executeQuery(suppliersQuery);

    // 7. Get open alerts
    const alertsQuery = `
      SELECT 
        a.id, a.alert_type, a.severity, a.message, a.created_at,
        p.name as product_name,
        w.name as warehouse_name
      FROM alerts a
      LEFT JOIN products p ON a.product_id = p.id
      LEFT JOIN warehouses w ON a.warehouse_id = w.id
      WHERE a.is_resolved = false
      ORDER BY a.created_at DESC
    `;
    const alerts = await executeQuery(alertsQuery);

    const result = {
      summary,
      products,
      lowStock,
      expiring,
      expired,
      warehouses,
      suppliers,
      alerts,
      timestamp: new Date().toISOString()
    };

    logger.info('Comprehensive inventory fetched successfully');
    return result;

  } catch (error: any) {
    logger.error('Error fetching comprehensive inventory', error);
    throw new DatabaseError(`Failed to fetch comprehensive inventory: ${error.message}`);
  }
}

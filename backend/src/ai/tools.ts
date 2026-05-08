/**
 * Tool Definitions for LangGraph Agent
 * 
 * Defines all available tools for the AI agent
 * Tools act as bridge between LLM and backend services
 */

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
  getComprehensiveInventory,
} from '../services/inventoryService';
import { executeQuery } from '../config/database';
import logger from '../utils/logger';

/**
 * Tool execution interface
 */
interface ToolInput {
  [key: string]: any;
}

interface ToolResult {
  success: boolean;
  data?: any;
  error?: string;
}

/**
 * Get Low Stock Items Tool
 */
export async function get_low_stock_items(input: ToolInput): Promise<ToolResult> {
  try {
    logger.info('Executing get_low_stock_items', input);
    const threshold = input.threshold || 50;
    const warehouseId = input.warehouse_id;
    const results = await getLowStockItems(threshold, warehouseId);
    return {
      success: true,
      data: {
        count: results.length,
        items: results,
        summary: `Found ${results.length} products with low stock levels`,
      },
    };
  } catch (error) {
    logger.error('Error in get_low_stock_items', error);
    return {
      success: false,
      error: `Failed to retrieve low stock items: ${error}`,
    };
  }
}

/**
 * Get Inventory by Product Tool - accepts product_id OR search term
 */
export async function get_inventory_by_product(input: ToolInput): Promise<ToolResult> {
  try {
    logger.info('Executing get_inventory_by_product', input);
    
    const productId = input.product_id;
    const search = input.search;
    
    let results;
    
    if (productId) {
      // Direct product lookup by ID
      results = await getInventoryByProduct(productId);
    } else if (search && search.trim().length > 0) {
      // Search by name/SKU and get stock info
      const searchResults = await searchProducts(search, 20);
      
      // Get inventory for each product
      const inventoryPromises = searchResults.map(async (product: any) => {
        const invQuery = `
          SELECT COALESCE(SUM(quantity_on_hand), 0) as total_stock
          FROM inventory WHERE product_id = $1
        `;
        const invResult = await executeQuery(invQuery, [product.id]);
        return { ...product, total_quantity: invResult[0]?.total_stock || 0 };
      });
      
      results = await Promise.all(inventoryPromises);
      logger.info('Search results with stock:', results.length);
    } else {
      return { success: false, error: 'product_id or search is required' };
    }
    
    return {
      success: true,
      data: {
        search: search || String(productId),
        products: results,
        count: results.length,
      },
    };
  } catch (error) {
    logger.error('Error in get_inventory_by_product', error);
    return {
      success: false,
      error: `Failed to retrieve product inventory: ${error}`,
    };
  }
}

/**
 * Get Expiring Products Tool
 */
export async function get_expiring_products(input: ToolInput): Promise<ToolResult> {
  try {
    logger.info('Executing get_expiring_products', input);
    const daysUntilExpiry = input.days_until_expiry || 7;
    const warehouseId = input.warehouse_id;
    const results = await getExpiringProducts(daysUntilExpiry, warehouseId);
    return {
      success: true,
      data: {
        days_threshold: daysUntilExpiry,
        count: results.length,
        items: results,
        summary: `Found ${results.length} products expiring within ${daysUntilExpiry} days`,
      },
    };
  } catch (error) {
    logger.error('Error in get_expiring_products', error);
    return {
      success: false,
      error: `Failed to retrieve expiring products: ${error}`,
    };
  }
}

/**
 * Get Warehouse Inventory Tool
 */
export async function get_warehouse_inventory(input: ToolInput): Promise<ToolResult> {
  try {
    logger.info('Executing get_warehouse_inventory', input);
    const warehouseId = input.warehouse_id;
    if (!warehouseId) {
      // Return all warehouses if no specific warehouse ID
      const results = await getAllWarehousesInventory();
      return {
        success: true,
        data: {
          warehouses: results,
          total_warehouses: results.length,
        },
      };
    }
    const result = await getWarehouseInventory(warehouseId);
    return {
      success: true,
      data: result,
    };
  } catch (error) {
    logger.error('Error in get_warehouse_inventory', error);
    return {
      success: false,
      error: `Failed to retrieve warehouse inventory: ${error}`,
    };
  }
}

/**
 * Get Inventory Summary Tool
 */
export async function get_inventory_summary(input: ToolInput): Promise<ToolResult> {
  try {
    logger.info('Executing get_inventory_summary', input);
    const result = await getInventorySummary();
    return {
      success: true,
      data: result,
    };
  } catch (error) {
    logger.error('Error in get_inventory_summary', error);
    return {
      success: false,
      error: `Failed to retrieve inventory summary: ${error}`,
    };
  }
}

/**
 * Search Products Tool
 */
export async function search_products(input: ToolInput): Promise<ToolResult> {
  try {
    logger.info('Executing search_products', input);
    const query = input.query;
    if (!query || query.trim().length === 0) {
      return { success: false, error: 'query parameter is required and cannot be empty' };
    }
    const results = await searchProducts(query, 20);
    return {
      success: true,
      data: {
        query,
        count: results.length,
        products: results,
      },
    };
  } catch (error) {
    logger.error('Error in search_products', error);
    return {
      success: false,
      error: `Failed to search products: ${error}`,
    };
  }
}

/**
 * Get Stock Movements Tool
 */
export async function get_stock_movements(input: ToolInput): Promise<ToolResult> {
  try {
    logger.info('Executing get_stock_movements', input);
    const productId = input.product_id;
    const warehouseId = input.warehouse_id;
    const days = input.days || 30;
    const results = await getStockMovements(productId, warehouseId, days);
    return {
      success: true,
      data: {
        period_days: days,
        count: results.length,
        movements: results,
      },
    };
  } catch (error) {
    logger.error('Error in get_stock_movements', error);
    return {
      success: false,
      error: `Failed to retrieve stock movements: ${error}`,
    };
  }
}

/**
 * Get Supplier Information Tool
 */
export async function get_supplier_information(input: ToolInput): Promise<ToolResult> {
  try {
    logger.info('Executing get_supplier_information', input);
    const supplierId = input.supplier_id;
    const results = await getSupplierInformation(supplierId);
    return {
      success: true,
      data: {
        count: results.length,
        suppliers: results,
      },
    };
  } catch (error) {
    logger.error('Error in get_supplier_information', error);
    return {
      success: false,
      error: `Failed to retrieve supplier information: ${error}`,
    };
  }
}

/**
 * Tool registry
 */
export const TOOL_REGISTRY = {
  get_low_stock_items,
  get_inventory_by_product,
  get_expiring_products,
  get_warehouse_inventory,
  get_inventory_summary,
  search_products,
  get_stock_movements,
  get_supplier_information,
  get_comprehensive_inventory,
  answer_general_question,
  get_expired_products,
};

/**
 * Tool schemas for Gemini
 */
export const TOOL_SCHEMAS = [
  {
    name: 'get_low_stock_items',
    description:
      'Retrieves products with low stock levels. Can filter by warehouse. Returns items below reorder point.',
    inputSchema: {
      type: 'object',
      properties: {
        threshold: {
          type: 'number',
          description: 'Stock quantity threshold. Default is 50 units.',
        },
        warehouse_id: {
          type: 'number',
          description: 'Optional: Filter by specific warehouse ID',
        },
      },
    },
  },
  {
    name: 'get_inventory_by_product',
    description:
      'Gets complete inventory information for a specific product across all warehouses',
    inputSchema: {
      type: 'object',
      properties: {
        product_id: {
          type: 'number',
          description: 'The product ID to retrieve inventory for (required)',
        },
      },
      required: ['product_id'],
    },
  },
  {
    name: 'get_expiring_products',
    description:
      'Finds products that are expiring soon or already expired. Useful for inventory risk analysis.',
    inputSchema: {
      type: 'object',
      properties: {
        days_until_expiry: {
          type: 'number',
          description: 'Number of days to look ahead. Default is 7 days.',
        },
        warehouse_id: {
          type: 'number',
          description: 'Optional: Filter by specific warehouse ID',
        },
      },
    },
  },
  {
    name: 'get_warehouse_inventory',
    description:
      'Gets comprehensive inventory summary for one or all warehouses. Shows stock levels, low stock counts, and capacity info.',
    inputSchema: {
      type: 'object',
      properties: {
        warehouse_id: {
          type: 'number',
          description: 'Optional: Specific warehouse ID. If omitted, returns all warehouses.',
        },
      },
    },
  },
  {
    name: 'get_inventory_summary',
    description:
      'Gets high-level inventory statistics including total products, warehouses, stock levels, and alerts.',
    inputSchema: {
      type: 'object',
      properties: {},
    },
  },
  {
    name: 'search_products',
    description:
      'Searches for products by name, SKU, or category. Useful when you need to find specific products.',
    inputSchema: {
      type: 'object',
      properties: {
        query: {
          type: 'string',
          description: 'Search query (product name, SKU, or category)',
        },
      },
      required: ['query'],
    },
  },
  {
    name: 'get_stock_movements',
    description:
      'Retrieves recent stock movements (inbound, outbound, transfers) for products or warehouses.',
    inputSchema: {
      type: 'object',
      properties: {
        product_id: {
          type: 'number',
          description: 'Optional: Filter by product ID',
        },
        warehouse_id: {
          type: 'number',
          description: 'Optional: Filter by warehouse ID',
        },
        days: {
          type: 'number',
          description: 'Number of days to look back. Default is 30.',
        },
      },
    },
  },
  {
    name: 'get_supplier_information',
    description:
      'Gets information about suppliers including contact details and products they supply.',
    inputSchema: {
      type: 'object',
      properties: {
        supplier_id: {
          type: 'number',
          description: 'Optional: Specific supplier ID. If omitted, returns all suppliers.',
        },
      },
    },
  },
  {
    name: 'get_comprehensive_inventory',
    description:
      'Gets ALL inventory data including products, low stock, expiring items, warehouses, and suppliers. Use this for any inventory question.',
    inputSchema: {
      type: 'object',
      properties: {},
    },
  },
];

/**
 * Get Comprehensive Inventory Tool
 * Fetches all inventory data in one call
 */
export async function get_comprehensive_inventory(input: ToolInput): Promise<ToolResult> {
  try {
    logger.info('Executing get_comprehensive_inventory');
    const result = await getComprehensiveInventory();
    return {
      success: true,
      data: result,
    };
  } catch (error) {
    logger.error('Error in get_comprehensive_inventory', error);
    return {
      success: false,
      error: `Failed to retrieve comprehensive inventory: ${error}`,
    };
  }
}

/**
 * Answer General Question Tool
 * For non-inventory questions like greetings, project help, etc.
 */
export async function answer_general_question(input: ToolInput): Promise<ToolResult> {
  try {
    const question = input.question || '';
    
    // Simple responses for common queries
    const lowerQuestion = question.toLowerCase();
    
    if (lowerQuestion.includes('who') || lowerQuestion.includes('what')) {
      return {
        success: true,
        data: {
          answer: "I'm the Lanka Milk Foods Inventory Assistant, an AI-powered chatbot that helps you manage inventory, check stock levels, track expiring products, and more!"
        }
      };
    }
    
    if (lowerQuestion.includes('help')) {
      return {
        success: true,
        data: {
          answer: "I can help you with:\n• Stock levels and product availability\n• Expiring products\n• Warehouse inventory\n• Low stock alerts\n• Reorder recommendations\n• Stock movements\n\nJust ask me a question!"
        }
      };
    }
    
    return {
      success: true,
      data: {
        answer: "I'm here to help with inventory management questions. Ask me about stock levels, expiring products, warehouse inventory, or any other inventory-related topic!"
      }
    };
  } catch (error) {
    logger.error('Error in answer_general_question', error);
    return {
      success: false,
      error: `Failed to answer question: ${error}`,
    };
  }
}

/**
 * Get Expired Products Tool
 */
export async function get_expired_products(input: ToolInput): Promise<ToolResult> {
  try {
    logger.info('Executing get_expired_products');
    const result = await getExpiringProducts(0); // 0 days = already expired
    return {
      success: true,
      data: {
        count: result.length,
        items: result,
        message: result.length === 0 ? 'No expired products found' : `${result.length} products have expired`
      },
    };
  } catch (error) {
    logger.error('Error in get_expired_products', error);
    return {
      success: false,
      error: `Failed to get expired products: ${error}`,
    };
  }
}

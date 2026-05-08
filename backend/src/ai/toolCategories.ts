/**
 * Tool Categories - LangGraph Style Organization
 * 
 * Organized tool groups for intelligent routing
 */

export interface ToolCategory {
  name: string;
  description: string;
  tools: ToolDefinition[];
}

export interface ToolDefinition {
  name: string;
  description: string;
  parameters: Record<string, any>;
  category: string;
}

/**
 * Tool Categories
 */
export const TOOL_CATEGORIES: ToolCategory[] = [
  {
    name: 'Inventory',
    description: 'Stock questions and product availability',
    tools: [
      {
        name: 'get_low_stock_items',
        description: 'Get products below reorder point',
        parameters: { threshold: { type: 'number', default: 50 } },
        category: 'Inventory'
      },
      {
        name: 'get_inventory_by_product',
        description: 'Get inventory by product name, SKU, or ID',
        parameters: { search: { type: 'string' } },
        category: 'Inventory'
      },
      {
        name: 'get_inventory_by_category',
        description: 'Get inventory by product category',
        parameters: { category: { type: 'string' } },
        category: 'Inventory'
      },
      {
        name: 'get_inventory_by_warehouse',
        description: 'Get inventory by warehouse name or ID',
        parameters: { warehouse: { type: 'string' } },
        category: 'Inventory'
      },
      {
        name: 'get_inventory_summary',
        description: 'Get overall inventory summary',
        parameters: {},
        category: 'Inventory'
      }
    ]
  },
  {
    name: 'Expiry',
    description: 'Expiry and quality management',
    tools: [
      {
        name: 'get_expiring_products',
        description: 'Get products expiring within days',
        parameters: { days: { type: 'number', default: 30 } },
        category: 'Expiry'
      },
      {
        name: 'get_expired_products',
        description: 'Get already expired products',
        parameters: {},
        category: 'Expiry'
      }
    ]
  },
  {
    name: 'Replenishment',
    description: 'Restock and planning recommendations',
    tools: [
      {
        name: 'get_reorder_recommendations',
        description: 'Get products that need reordering',
        parameters: {},
        category: 'Replenishment'
      },
      {
        name: 'get_safety_stock_status',
        description: 'Check safety stock levels',
        parameters: {},
        category: 'Replenishment'
      }
    ]
  },
  {
    name: 'Movement',
    description: 'Stock movements and history',
    tools: [
      {
        name: 'get_stock_movements',
        description: 'Get recent stock movements',
        parameters: { days: { type: 'number', default: 30 } },
        category: 'Movement'
      }
    ]
  },
  {
    name: 'Warehouse',
    description: 'Warehouse and location queries',
    tools: [
      {
        name: 'get_warehouse_inventory',
        description: 'Get inventory for specific warehouse',
        parameters: { warehouse: { type: 'string' } },
        category: 'Warehouse'
      },
      {
        name: 'get_warehouse_status',
        description: 'Get warehouse operational status',
        parameters: { warehouse: { type: 'string' } },
        category: 'Warehouse'
      }
    ]
  },
  {
    name: 'Supplier',
    description: 'Supplier and procurement',
    tools: [
      {
        name: 'get_supplier_information',
        description: 'Get supplier details',
        parameters: { supplier: { type: 'string' } },
        category: 'Supplier'
      }
    ]
  },
  {
    name: 'General',
    description: 'Non-inventory questions',
    tools: [
      {
        name: 'answer_general_question',
        description: 'Answer general questions about the system',
        parameters: { question: { type: 'string' } },
        category: 'General'
      },
      {
        name: 'classify_intent',
        description: 'Classify user intent to route to correct category',
        parameters: { message: { type: 'string' } },
        category: 'Classification'
      }
    ]
  }
];

/**
 * Flatten all tools for registry
 */
export function getAllTools(): Record<string, any> {
  const tools: Record<string, any> = {};
  
  for (const category of TOOL_CATEGORIES) {
    for (const tool of category.tools) {
      tools[tool.name] = tool;
    }
  }
  
  return tools;
}

/**
 * Get tool categories for display
 */
export function getToolCategoriesList(): string {
  let list = 'Available Tool Categories:\n\n';
  
  for (const category of TOOL_CATEGORIES) {
    list += `${category.name} Tools:\n`;
    for (const tool of category.tools) {
      list += `  • ${tool.name}: ${tool.description}\n`;
    }
    list += '\n';
  }
  
  return list;
}
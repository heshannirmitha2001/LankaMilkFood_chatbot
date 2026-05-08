/**
 * Intent Classifier
 * 
 * Routes user questions to the correct tool category
 */

import { TOOL_CATEGORIES } from './toolCategories';
import logger from '../utils/logger';

/**
 * Classification result
 */
export interface IntentClassification {
  category: string;
  tool: string;
  confidence: number;
  parameters: Record<string, any>;
  needsClarification: boolean;
}

/**
 * Classify user intent using LLM - Improved prompt
 */
export async function classifyIntent(
  userMessage: string,
  callLLM: (prompt: string, temp?: number) => Promise<string>
): Promise<IntentClassification> {
  // First try keyword-based (faster and more reliable)
  const keywordResult = fallbackClassify(userMessage.toLowerCase(), userMessage);
  
  // Try LLM for more intelligent classification
  const prompt = `You are an inventory assistant. Map this question to the best tool.

Question: "${userMessage}"

Rules:
- "risk" or "issue" or "problem" or "alert" → get_comprehensive_inventory
- "available products" or "list products" or "what products" → get_comprehensive_inventory
- "inventory" or "stock overview" or "summary" → get_comprehensive_inventory
- "how many" or "stock" or "quantity" → get_inventory_summary
- "milk powder" or "yogurt" or product name → get_inventory_by_product (extract product name as "search")
- "expir" → get_expiring_products  
- "expired" → get_expired_products
- "low stock" → get_low_stock_items
- "warehouse" → get_warehouse_inventory
- "movement" or "received" → get_stock_movements
- "supplier" → get_supplier_information
- "hi" or "hello" → answer_general_question

Output JSON only: {"tool": "...", "parameters": {...}}`;

  try {
    const response = await callLLM(prompt, 0.2);
    console.log('=== GEMINI INTENT RESPONSE ===');
    console.log(response);
    console.log('===============================');
    
    // Try to extract JSON from response
    let parsed: any;
    try {
      parsed = JSON.parse(response);
    } catch {
      // Try to extract JSON from natural language response
      const jsonMatch = response.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        parsed = JSON.parse(jsonMatch[0]);
      } else {
        throw new Error('No valid JSON found');
      }
    }
    
    if (parsed.tool && parsed.parameters) {
      return {
        category: 'Inventory',
        tool: parsed.tool,
        confidence: 0.7,
        parameters: parsed.parameters,
        needsClarification: false
      };
    }
  } catch (error) {
    console.log('LLM classification error:', error);
    logger.warn('LLM classification failed, using keyword fallback');
  }
  
  // Use keyword-based result
  return keywordResult;
}

/**
 * Keyword-based fallback classification
 */
function fallbackClassify(query: string, originalMessage: string): IntentClassification {
  // Greeting
  if (query === 'hi' || query === 'hello' || query === 'hey') {
    return {
      category: 'General',
      tool: 'answer_general_question',
      confidence: 0.9,
      parameters: { question: originalMessage },
      needsClarification: false
    };
  }
  
  // Expiry
  if (query.includes('expired')) {
    return {
      category: 'Expiry',
      tool: 'get_expired_products',
      confidence: 0.85,
      parameters: {},
      needsClarification: false
    };
  }

  if (query.includes('expir') || query.includes('expire') || query.includes('shelf life')) {
    return {
      category: 'Expiry',
      tool: 'get_expiring_products',
      confidence: 0.8,
      parameters: { days: 30 },
      needsClarification: false
    };
  }

  // Risks and alerts
  if (query.includes('risk') || query.includes('issue') || query.includes('problem') || query.includes('alert')) {
    return {
      category: 'Inventory',
      tool: 'get_comprehensive_inventory',
      confidence: 0.8,
      parameters: {},
      needsClarification: false
    };
  }

  // Inventory overview
  if (query.includes('inventory') || query.includes('stock overview') || query.includes('summary')) {
    return {
      category: 'Inventory',
      tool: 'get_comprehensive_inventory',
      confidence: 0.75,
      parameters: {},
      needsClarification: false
    };
  }
  
  // Low stock / reorder
  if ((query.includes('low') && query.includes('stock')) || query.includes('reorder') || query.includes('running low')) {
    return {
      category: 'Inventory',
      tool: 'get_low_stock_items',
      confidence: 0.8,
      parameters: { threshold: 50 },
      needsClarification: false
    };
  }
  
  // Warehouse specific
  if (query.includes('warehouse') || query.includes('colombo') || query.includes('kandy') || query.includes('galle')) {
    return {
      category: 'Warehouse',
      tool: 'get_warehouse_inventory',
      confidence: 0.7,
      parameters: { warehouse: extractWarehouse(query) },
      needsClarification: false
    };
  }
  
  // Supplier
  if (query.includes('supplier') || query.includes('vendor')) {
    return {
      category: 'Supplier',
      tool: 'get_supplier_information',
      confidence: 0.7,
      parameters: {},
      needsClarification: false
    };
  }
  
  // Movement
  if (query.includes('movement') || query.includes('inbound') || query.includes('outbound') || query.includes('received')) {
    return {
      category: 'Movement',
      tool: 'get_stock_movements',
      confidence: 0.7,
      parameters: { days: 30 },
      needsClarification: false
    };
  }
  
  // Product search - only for specific product queries like "is there X" or "show me X"
  // Not for "how many" which should go to summary
  if (query.includes('available products') || query.includes('list products') || query.includes('what products')) {
    return {
      category: 'Inventory',
      tool: 'get_comprehensive_inventory',
      confidence: 0.75,
      parameters: {},
      needsClarification: false
    };
  }

  if (query.includes('available') || query.includes('have there') || query.includes('is there')) {
    return {
      category: 'Inventory',
      tool: 'get_inventory_by_product',
      confidence: 0.7,
      parameters: { search: extractProductSearch(query) },
      needsClarification: false
    };
  }
  
  // "how many" - if specific product, search; otherwise summary
  if (query.includes('how many')) {
    const search = extractProductSearch(query);
    if (search && search.length > 2) {
      return {
        category: 'Inventory',
        tool: 'get_inventory_by_product',
        confidence: 0.6,
        parameters: { search },
        needsClarification: false
      };
    } else {
      return {
        category: 'Inventory',
        tool: 'get_inventory_summary',
        confidence: 0.8,
        parameters: {},
        needsClarification: false
      };
    }
  }
  
  // Default to inventory summary
  return {
    category: 'Inventory',
    tool: 'get_inventory_summary',
    confidence: 0.5,
    parameters: {},
    needsClarification: false
  };
}

/**
 * Extract warehouse name from query
 */
function extractWarehouse(query: string): string {
  if (query.includes('colombo')) return 'Colombo';
  if (query.includes('kandy')) return 'Kandy';
  if (query.includes('galle')) return 'Galle';
  return '';
}

/**
 * Extract product search term from query
 */
function extractProductSearch(query: string): string {
  // Common product names in the database
  const products = ['milk powder', 'fresh milk', 'yogurt', 'cheese', 'butter', 'condensed milk', 'milk', 'powder', 'yoghurt'];
  
  // Check if query contains any known product
  for (const product of products) {
    if (query.includes(product)) {
      return product;
    }
  }
  
  // Otherwise, clean up the query
  return query
    .replace(/is|are|do you have|show me|find|search|how many|product|available|there|any|stock|there in/gi, '')
    .replace(/\?/g, '')
    .trim();
}
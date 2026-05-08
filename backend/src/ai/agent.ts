/**
 * Inventory Agent - LangGraph Style Architecture
 * 
 * Uses intent classification to route to correct tool category
 */

import { TOOL_REGISTRY } from './tools';
import { classifyIntent } from './intentClassifier';
import logger from '../utils/logger';
import { ServiceError } from '../utils/errors';

/**
 * Agent state interface
 */
export interface AgentState {
  messages: Array<{
    role: 'user' | 'assistant' | 'system';
    content: string;
  }>;
  toolCalls: Array<{
    toolName: string;
    input: Record<string, any>;
    result?: any;
  }>;
  finalResponse: string;
  conversationContext: string;
}

/**
 * Call Gemini API for LLM processing
 */
import { callGemini } from '../services/geminiService';

async function callLLM(prompt: string, temperature: number = 0.2): Promise<string> {
  return await callGemini(prompt, temperature);
}


/**
 * GLOBAL SYSTEM PROMPT - Affects ALL prompts
 */
const GLOBAL_SYSTEM_PROMPT = `You are an AI inventory assistant for Lanka Milk Foods, Sri Lanka.

GUIDELINES:
- Answer clearly with inventory-backed facts
- Use professional, plain business language
- Never expose tool names or internal reasoning
- Never output raw JSON fields
- Use bullet points for lists
- If information is unavailable, say so clearly
- Only answer using verified inventory data
- Provide detailed, explanatory answers when the user asks for detail

CORE RULES:
- Only use information explicitly provided in tool or inventory data
- Never assume, infer, or generalize missing information
- If data is not available, clearly say "No data available"
- Do NOT make absolute statements like "all items are safe" unless explicitly confirmed by data
- Do NOT add external assumptions or conclusions beyond provided data

RESPONSE RULES:
- Start with a direct answer first
- Use bullet points for multiple items
- Keep responses concise by default, but expand with explanation when requested
- Do NOT include reasoning, explanations of system behavior, or internal processing
- Do NOT mention tools, APIs, or internal processing

STYLE:
- Clear and operational
- Avoid corporate jargon
- Avoid phrases like: "mitigate risks", "at this moment", "please refer directly", "comprehensive insights"`;

const TOOL_CALLING_PROMPT = `Analyze the user's inventory question and select the appropriate tool.

Available Tools:
- get_comprehensive_inventory: Use for broad inventory questions, risks, summaries, and product lists
- get_low_stock_items: Products below reorder points
- get_expiring_products: Products expiring soon
- get_expired_products: Products already expired
- get_warehouse_inventory: Warehouse stock levels
- get_inventory_summary: Overall inventory overview
- search_products: Find specific products
- get_stock_movements: Recent stock changes
- get_supplier_information: Supplier details

Respond with ONLY the tool name and parameters in this format:
TOOL: <tool_name>
PARAMS: <JSON>`;

const RESPONSE_FORMATTER_PROMPT = `${GLOBAL_SYSTEM_PROMPT}

You have retrieved this inventory data:
{context}

User question: {question}

Format the response professionally. Do not mention tool names or internal details.`;

const LLM_POLISH_PROMPT = `${GLOBAL_SYSTEM_PROMPT}

Draft response: {draft}

Polish this response to be:
- Clear and concise
- Professional business language
- Properly formatted with bullet points
- Under 120 words

Do not add new information - only refine the response.`;

/**
 * Create RAG context from tool results - clean format
 */
function createRAGContext(toolResults: Array<{ toolName: string; result: any }>): string {
  let context = 'INVENTORY DATA:\n\n';

  for (const result of toolResults) {
    if (result.result?.success) {
      const data = result.result.data;
      
      // Handle comprehensive inventory data structure
      if (data.summary) {
        // Summary
        context += '📊 OVERVIEW:\n';
        context += `• Total Products: ${data.summary.total_products}\n`;
        context += `• Total Warehouses: ${data.summary.total_warehouses}\n`;
        context += `• Total Stock: ${data.summary.total_stock} units\n`;
        context += `• Available: ${data.summary.total_available} units\n\n`;
        
        // Low stock items
        if (data.lowStock && data.lowStock.length > 0) {
          context += '⚠️ LOW STOCK ITEMS:\n';
          data.lowStock.forEach((item: any) => {
            context += `• ${item.name} (${item.category}): ${item.quantity_on_hand} units (reorder at ${item.reorder_point}) @ ${item.warehouse_name}\n`;
          });
          context += '\n';
        }
        
        // Expiring products
        if (data.expiring && data.expiring.length > 0) {
          context += '⏰ EXPIRING SOON:\n';
          data.expiring.forEach((item: any) => {
            context += `• ${item.name}: ${item.quantity} units - Expires ${item.expiry_date} (${item.days_until_expiry} days) @ ${item.warehouse_name}\n`;
          });
          context += '\n';
        }

        // Expired products
        if (data.expired && data.expired.length > 0) {
          context += '🛑 EXPIRED ITEMS:\n';
          data.expired.forEach((item: any) => {
            context += `• ${item.name}: ${item.quantity} units - Expired ${item.expiry_date} @ ${item.warehouse_name}\n`;
          });
          context += '\n';
        }

        // Open alerts
        if (data.alerts && data.alerts.length > 0) {
          context += '🚨 OPEN ALERTS:\n';
          data.alerts.forEach((item: any) => {
            const sev = item.severity ? ` (${item.severity})` : '';
            const product = item.product_name ? item.product_name : 'Unlinked product';
            const wh = item.warehouse_name ? ` @ ${item.warehouse_name}` : '';
            context += `• ${item.alert_type}${sev}: ${product}${wh} - ${item.message}\n`;
          });
          context += '\n';
        }
        
        // Warehouses
        if (data.warehouses && data.warehouses.length > 0) {
          context += '🏭 WAREHOUSES:\n';
          data.warehouses.forEach((w: any) => {
            context += `• ${w.name} (${w.city}): ${w.total_quantity} units (${w.product_types} products)\n`;
          });
          context += '\n';
        }
        
        // Products list
        if (data.products && data.products.length > 0) {
          context += '📦 PRODUCTS:\n';
          data.products.slice(0, 10).forEach((p: any) => {
            context += `• ${p.name} (${p.sku}): ${p.total_quantity} units - ${p.category}\n`;
          });
          if (data.products.length > 10) {
            context += `... and ${data.products.length - 10} more products\n`;
          }
          context += '\n';
        }
      }
      else if (data.items && Array.isArray(data.items)) {
        context += '\n📦 Products:\n';
        data.items.slice(0, 10).forEach((item: any) => {
          const name = item.name || item.product_name || 'Unknown';
          const qty = item.quantity_on_hand || item.quantity || item.qty || 0;
          const warehouse = item.warehouse_name || item.location || '';
          const expiry = item.expiry_date ? ` (Expires: ${item.expiry_date})` : '';
          context += `• ${name}: ${qty} units${warehouse ? ` @ ${warehouse}` : ''}${expiry}\n`;
        });
        if (data.count > 10) context += `... and ${data.count - 10} more\n`;
      } 
      else if (data.warehouses && Array.isArray(data.warehouses)) {
        context += '\n🏭 Warehouses:\n';
        data.warehouses.forEach((w: any) => {
          const name = w.name || w.warehouse_name;
          const qty = w.total_quantity || w.total_stock || 0;
          context += `• ${name}: ${qty} units\n`;
        });
      }
      else if (data.total_products !== undefined) {
        context += '\n📊 Summary:\n';
        context += `• Total Products: ${data.total_products}\n`;
        context += `• Total Warehouses: ${data.total_warehouses}\n`;
        context += `• Total Stock: ${data.total_stock_quantity || 0} units\n`;
        context += `• Available: ${data.total_available_quantity || 0} units\n`;
      }
      else if (data.products && Array.isArray(data.products)) {
        context += '\n🔍 Search Results:\n';
        data.products.slice(0, 10).forEach((p: any) => {
          context += `• ${p.name} (${p.sku}) - ${p.category || ''}\n`;
        });
      }
      else if (Array.isArray(data)) {
        context += '\n📋 Results:\n';
        data.slice(0, 10).forEach((item: any) => {
          context += `• ${JSON.stringify(item).substring(0, 100)}\n`;
        });
      }
      else {
        context += `\n${JSON.stringify(data).substring(0, 500)}\n`;
      }
    } else {
      context += `\n⚠️ Error: ${result.result?.error || 'Unknown error'}\n`;
    }
  }

  return context;
}

/**
 * Format response directly from actual database data (no hallucination)
 */
async function formatResponseFromData(
  toolResults: Array<{ toolName: string; result: any }>,
  toolName: string,
  userMessage: string
): Promise<string> {
  if (toolResults.length === 0) {
    return 'No data available for your query.';
  }

  const result = toolResults[0];
  if (!result.result?.success) {
    return `Error: ${result.result?.error || 'Unknown error'}`;
  }

  const data = result.result.data;
  const query = userMessage.toLowerCase();

  // Handle comprehensive inventory data
  if (toolName === 'get_comprehensive_inventory' && data.summary) {
    let response = '';
    
    // Check what user is asking about
    if (query.includes('risk') || query.includes('issue') || query.includes('problem') || query.includes('alert')) {
      response = 'INVENTORY RISK SUMMARY:\n';
      const lowStockCount = data.lowStock?.length || 0;
      const expiringCount = data.expiring?.length || 0;
      const expiredCount = data.expired?.length || 0;
      const alertCount = data.alerts?.length || 0;

      response += `• Low stock items: ${lowStockCount}\n`;
      response += `• Expiring soon: ${expiringCount}\n`;
      response += `• Already expired: ${expiredCount}\n`;
      response += `• Open alerts: ${alertCount}\n`;

      if (lowStockCount > 0) {
        response += '\nLOW STOCK DETAILS:\n';
        data.lowStock.slice(0, 15).forEach((item: any) => {
          response += `• ${item.name} (${item.category}): ${item.quantity_on_hand} units (reorder at ${item.reorder_point}) @ ${item.warehouse_name}\n`;
        });
      }

      if (expiringCount > 0) {
        response += '\nEXPIRING SOON:\n';
        data.expiring.slice(0, 15).forEach((item: any) => {
          response += `• ${item.name}: ${item.quantity} units - Expires ${item.expiry_date} (${item.days_until_expiry} days) @ ${item.warehouse_name}\n`;
        });
      }

      if (expiredCount > 0) {
        response += '\nEXPIRED ITEMS:\n';
        data.expired.slice(0, 15).forEach((item: any) => {
          response += `• ${item.name}: ${item.quantity} units - Expired ${item.expiry_date} @ ${item.warehouse_name}\n`;
        });
      }

      if (alertCount > 0) {
        response += '\nOPEN ALERTS:\n';
        data.alerts.slice(0, 15).forEach((item: any) => {
          const sev = item.severity ? ` (${item.severity})` : '';
          const product = item.product_name ? `${item.product_name}` : 'Unlinked product';
          const wh = item.warehouse_name ? ` @ ${item.warehouse_name}` : '';
          response += `• ${item.alert_type}${sev}: ${product}${wh} - ${item.message}\n`;
        });
      }
    }
    else if (query.includes('expir') || query.includes('expire')) {
      // Expiring products
      if (data.expiring && data.expiring.length > 0) {
        response = 'EXPIRING SOON:\n';
        data.expiring.forEach((item: any) => {
          response += `• ${item.name}: ${item.quantity} units - Expires ${item.expiry_date} (${item.days_until_expiry} days) @ ${item.warehouse_name}\n`;
        });
      } else {
        response = 'No products expiring soon in current data.';
      }
    }
    else if (query.includes('low') || query.includes('reorder') || query.includes('stock')) {
      // Low stock
      if (data.lowStock && data.lowStock.length > 0) {
        response = 'LOW STOCK ITEMS:\n';
        data.lowStock.forEach((item: any) => {
          response += `• ${item.name} (${item.category}): ${item.quantity_on_hand} units (Reorder at ${item.reorder_point}) @ ${item.warehouse_name}\n`;
        });
      } else {
        response = 'No low stock items found in current data.';
      }
    }
    else if (query.includes('warehouse')) {
      // Warehouse data
      if (data.warehouses && data.warehouses.length > 0) {
        response = 'WAREHOUSE STOCK:\n';
        data.warehouses.forEach((w: any) => {
          response += `• ${w.name} (${w.city}): ${w.total_quantity} units (${w.product_types} products)\n`;
        });
      } else {
        response = 'No warehouse data available.';
      }
    }
    else if (query.includes('product') || query.includes('available') || query.includes('have') || query.includes('search') || query.includes('how many') || query.includes('list')) {
      // Product search 
      if (data.products && data.products.length > 0) {
        response = 'PRODUCTS:\n';
        data.products.forEach((p: any) => {
          response += `• ${p.name} (${p.sku}): ${p.total_quantity} units - ${p.category}\n`;
        });
      } else {
        response = 'No products found in current data.';
      }
    }
    else {
      // Default - show summary
      response = `INVENTORY SUMMARY:\n`;
      response += `• Total Products: ${data.summary.total_products}\n`;
      response += `• Total Warehouses: ${data.summary.total_warehouses}\n`;
      response += `• Total Stock: ${data.summary.total_stock} units\n`;
      response += `• Available: ${data.summary.total_available} units\n`;
      
      if (data.lowStock && data.lowStock.length > 0) {
        response += `\n⚠️ Low Stock: ${data.lowStock.length} items\n`;
      }
      if (data.expiring && data.expiring.length > 0) {
        response += `⏰ Expiring Soon: ${data.expiring.length} items\n`;
      }
    }
    
    return response;
  }

  // Format based on tool type
  if (toolName === 'get_low_stock_items') {
    const items = data.items || data;
    if (!items || items.length === 0) {
      return 'No low stock items found in current data.';
    }
    
    let response = '⚠️ Low Stock Alert:\n\n';
    items.forEach((item: any) => {
      const name = item.name || 'Unknown';
      const qty = item.quantity_on_hand || 0;
      const reorder = item.reorder_point || 0;
      const available = item.quantity_available || (item.quantity_on_hand - (item.quantity_reserved || 0));
      const warehouse = item.warehouse_name || '';
      response += `• ${name}: ${qty} on hand, ${available} available (reorder at ${reorder})${warehouse ? ` - ${warehouse}` : ''}\n`;
    });
    return response;
  }

  if (toolName === 'get_expiring_products') {
    const items = data.items || data;
    if (!items || items.length === 0) {
      return 'No products expiring soon in current data.';
    }
    
    let response = '⏰ Products Expiring Soon:\n\n';
    items.forEach((item: any) => {
      const name = item.name || 'Unknown';
      const qty = item.quantity || 0;
      const expiry = item.expiry_date || 'Unknown';
      const days = item.days_until_expiry || 0;
      const warehouse = item.warehouse_name || '';
      response += `• ${name}: ${qty} units - Expires ${expiry} (${days} days)${warehouse ? ` at ${warehouse}` : ''}\n`;
    });
    return response;
  }

  if (toolName === 'get_inventory_summary') {
    const totalProducts = data.total_products || 0;
    const totalStock = data.total_stock_quantity || 0;
    const warehouses = data.total_warehouses || 0;
    const available = data.total_available_quantity || 0;
    
    return `📊 Inventory Overview:\n\n` +
      `• Total Products: ${totalProducts}\n` +
      `• Total Warehouses: ${warehouses}\n` +
      `• Total Stock: ${totalStock.toLocaleString()} units\n` +
      `• Available: ${available.toLocaleString()} units`;
  }

  if (toolName === 'get_warehouse_inventory') {
    const warehouses = data.warehouses || data;
    if (!warehouses || warehouses.length === 0) {
      return 'No warehouse data found.';
    }
    
    // Group by warehouse name to avoid duplicates
    const warehouseMap = new Map();
    warehouses.forEach((w: any) => {
      const name = w.name || w.warehouse_name || 'Unknown';
      const qty = w.total_quantity || 0;
      if (warehouseMap.has(name)) {
        warehouseMap.set(name, warehouseMap.get(name) + qty);
      } else {
        warehouseMap.set(name, qty);
      }
    });
    
    let response = '📦 Warehouse Stock Summary:\n\n';
    warehouseMap.forEach((qty, name) => {
      response += `• ${name}: ${qty} units\n`;
    });
    response += '\nTotal: ' + Array.from(warehouseMap.values()).reduce((a: number, b: number) => a + b, 0) + ' units across all warehouses';
    return response;
  }

  if (toolName === 'get_expired_products') {
    const items = data.items || data;
    if (!items || items.length === 0) {
      return 'No expired products found in current data.';
    }

    let response = '🛑 Expired Products:\n\n';
    items.forEach((item: any) => {
      const name = item.name || 'Unknown';
      const qty = item.quantity || 0;
      const expiry = item.expiry_date || 'Unknown';
      const warehouse = item.warehouse_name || '';
      response += `• ${name}: ${qty} units - Expired ${expiry}${warehouse ? ` @ ${warehouse}` : ''}\n`;
    });
    return response;
  }

  if (toolName === 'search_products' || toolName === 'get_inventory_by_product') {
    const products = data.products || data;
    if (!products || products.length === 0) {
      if (data.suggestions && data.suggestions.length > 0) {
        let suggestionText = 'No products found matching your search.\n\nClosest matches:\n';
        data.suggestions.forEach((s: any) => {
          suggestionText += `• ${s.name}\n`;
        });
        return suggestionText;
      }
      return 'No products found matching your search.';
    }

    const hasWarehouseRows = products.some((p: any) => p.warehouse_name);

    if (hasWarehouseRows) {
      const productName = products[0]?.name || 'Product';
      let response = `📦 ${productName} Availability:\n\n`;
      let totalOnHand = 0;
      let totalAvailable = 0;
      products.forEach((row: any) => {
        const onHand = row.quantity_on_hand || 0;
        const available = row.quantity_available || (row.quantity_on_hand - (row.quantity_reserved || 0));
        totalOnHand += onHand;
        totalAvailable += available;
        response += `• ${row.warehouse_name}: ${onHand} on hand, ${available} available\n`;
      });
      response += `\nTotal on hand: ${totalOnHand} units\n`;
      response += `Total available: ${totalAvailable} units`;

      if (data.matched?.name) {
        response += `\n\nMatched: ${data.matched.name}`;
      }

      return response;
    }
    
    let response = '🔍 Here\'s what I found:\n\n';
    products.forEach((p: any) => {
      const name = p.name || 'Unknown';
      const sku = p.sku || '';
      const cat = p.category || '';
      const supplier = p.supplier_name || '';
      const reorder = p.reorder_point || '';
      const totalQty = p.total_quantity || 0;
      response += `📌 ${name}\n`;
      response += `   SKU: ${sku} | Category: ${cat}\n`;
      response += `   Total stock: ${totalQty} units\n`;
      if (supplier) response += `   Supplier: ${supplier}\n`;
      if (reorder) response += `   Reorder point: ${reorder} units\n`;
      response += '\n';
    });
    return response;
  }

  // Default: return raw data info
  return `Data retrieved: ${JSON.stringify(data).substring(0, 200)}`;
}

/**
 * Execute tool and handle result
 */
async function executeTool(
  toolName: string,
  input: Record<string, any>
): Promise<any> {
  const tool = TOOL_REGISTRY[toolName as keyof typeof TOOL_REGISTRY];
  if (!tool) {
    throw new Error(`Tool ${toolName} not found`);
  }
  return await tool(input);
}

/**
 * Process tool calls from Gemini response
 */
async function processToolCalls(
  toolCalls: Array<{ name: string; args: Record<string, any> }>
): Promise<Array<{ toolName: string; result: any }>> {
  const results: Array<{ toolName: string; result: any }> = [];

  for (const toolCall of toolCalls) {
    try {
      logger.info(`Executing tool: ${toolCall.name}`, toolCall.args);
      const result = await executeTool(toolCall.name, toolCall.args);
      results.push({
        toolName: toolCall.name,
        result,
      });
    } catch (error) {
      logger.error(`Error executing tool ${toolCall.name}:`, error);
      results.push({
        toolName: toolCall.name,
        result: {
          success: false,
          error: `Failed to execute ${toolCall.name}: ${error}`,
        },
      });
    }
  }

  return results;
}

/**
 * Main agent function - LangGraph Style Architecture
 */
export async function runInventoryAgent(
  userMessage: string,
  conversationHistory: Array<{ role: 'user' | 'assistant'; content: string }> = []
): Promise<AgentState> {
  const state: AgentState = {
    messages: [
      ...conversationHistory,
      { role: 'user', content: userMessage },
    ],
    toolCalls: [],
    finalResponse: '',
    conversationContext: '',
  };

  try {
    logger.info('Starting inventory agent', { userMessage });

    // Handle greeting
    const query = userMessage.toLowerCase().trim();
    if (query === 'hi' || query === 'hello' || query === 'hey') {
      state.finalResponse = "Hi! I'm your Lanka Milk Foods inventory assistant. I can help you with:\n• Stock levels and product availability\n• Expiring products\n• Warehouse inventory\n• Reorder recommendations\n• Stock movements\n\nJust ask your question!";
      state.messages.push({ role: 'assistant', content: state.finalResponse });
      return state;
    }

    // Step 1: Classify user intent using LLM
    logger.info('Classifying user intent...');
    
    const classification = await classifyIntent(userMessage, callLLM);
    
    logger.info('Classified as:', classification.category, '- Tool:', classification.tool);

    // Step 2: Execute the classified tool
    let toolResults: Array<{ toolName: string; result: any }> = [];

    try {
      const result = await executeTool(classification.tool, classification.parameters);
      toolResults.push({ toolName: classification.tool, result });
    } catch (toolError) {
      logger.error('Tool execution failed', toolError);
      toolResults.push({ 
        toolName: classification.tool, 
        result: { success: false, error: String(toolError) } 
      });
    }

    // Create context from tool results
    const ragContext = createRAGContext(toolResults);
    state.conversationContext = ragContext;
    state.toolCalls = toolResults.map(tr => ({ toolName: tr.toolName, input: {}, result: tr.result }));

    // Use LLM to format response from retrieved data (LLM-first)
    logger.info('Generating response from retrieved data...');

    let formattedResponse = '';

    try {
      const responsePrompt = `${GLOBAL_SYSTEM_PROMPT}

Inventory Data:
${ragContext}

User Question: ${userMessage}

IMPORTANT: Only show data that is explicitly in the inventory data above. Do not invent or infer data.`;

      formattedResponse = await callLLM(responsePrompt, 0.2);
    } catch (llmError) {
      logger.error('LLM call failed', llmError);
    }

    // Fallback: format directly from actual data if LLM fails
    if (!formattedResponse) {
      formattedResponse = await formatResponseFromData(toolResults, classification.tool, userMessage);
    }
    
    // Set final response
    state.finalResponse = formattedResponse;
    state.messages.push({
      role: 'assistant',
      content: formattedResponse,
    });

    logger.info('Response ready', { 
      responseLength: formattedResponse.length,
    });

    logger.info('Agent completed', {
      toolCallsCount: state.toolCalls.length,
      responseLength: formattedResponse.length,
    });

    return state;
  } catch (error: any) {
    logger.error('=== ERROR IN AGENT ===', {
      message: error.message || String(error),
      stack: error.stack,
      name: error.name,
    });
    
    // Return a graceful fallback instead of crashing
    state.finalResponse = `I apologize, but I encountered an issue: ${error.message || 'Unknown error'}. Please try again.`;
    state.messages.push({
      role: 'assistant',
      content: state.finalResponse,
    });
    
    return state;
  }
}

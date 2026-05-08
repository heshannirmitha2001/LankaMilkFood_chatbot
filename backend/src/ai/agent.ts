/**
 * Inventory Agent - LangGraph Style Architecture
 * 
 * Uses intent classification to route to correct tool category
 */

import axios from 'axios';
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
 * Ollama API configuration
 */
const OLLAMA_BASE_URL = process.env.OLLAMA_BASE_URL || 'http://localhost:11434';
const OLLAMA_MODEL = process.env.OLLAMA_MODEL || 'phi3';

/**
 * Call Ollama API with temperature control
 */
async function callOllama(prompt: string, temperature: number = 0.2): Promise<string> {
  try {
    const response = await axios.post(`${OLLAMA_BASE_URL}/api/generate`, {
      model: OLLAMA_MODEL,
      prompt: prompt,
      stream: false,
      options: {
        temperature: temperature,
      },
    });
    return response.data.response;
  } catch (error: any) {
    logger.error('Ollama API error', error.message);
    throw new Error(`Ollama API failed: ${error.message}`);
  }
}


/**
 * GLOBAL SYSTEM PROMPT - Affects ALL prompts
 */
const GLOBAL_SYSTEM_PROMPT = `You are an AI inventory assistant for Lanka Milk Foods, Sri Lanka.

GUIDELINES:
- Answer clearly and concisely
- Use professional business language
- Never expose tool names or internal reasoning
- Never output raw JSON fields
- Avoid unnecessary explanations
- Use bullet points for lists
- If information is unavailable, say so clearly
- Only answer using verified inventory data
- Keep responses under 120 words unless detailed analysis is requested

CORE RULES:
- Only use information explicitly provided in tool or inventory data.
- Never assume, infer, or generalize missing information.
- If data is not available, clearly say "No data available".
- Do NOT make absolute statements like "all items are safe" unless explicitly confirmed by data.
- Do NOT add external assumptions or conclusions beyond provided data.

RESPONSE RULES:
- Start with a direct answer first.
- Use concise bullet points for multiple items.
- Keep responses under 120 words unless detailed analysis is requested.
- Do NOT include reasoning, explanations, or system behavior.
- Do NOT mention tools, APIs, or internal processing.
- Do NOT suggest manual checks unless the user explicitly requests it or data is missing.


STYLE:
- Keep answers short and operational
- Avoid corporate jargon
- Never use phrases like: "mitigate risks", "at this moment", "please refer directly", "comprehensive insights"
- Sound like a real warehouse worker, not a robot`;

const TOOL_CALLING_PROMPT = `Analyze the user's inventory question and select the appropriate tool.

Available Tools:
- get_low_stock_items: Products below reorder points
- get_expiring_products: Products expiring soon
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
    if (query.includes('expir') || query.includes('expire')) {
      // Expiring products
      if (data.expiring && data.expiring.length > 0) {
        response = 'EXPIRING SOON:\n';
        data.expiring.forEach((item: any) => {
          response += `• ${item.name}: ${item.quantity} units - Expires ${item.expiry_date} (${item.days_until_expiry} days) @ ${item.warehouse_name}\n`;
        });
      } else {
        response = 'No products expiring soon.';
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
        response = 'No low stock items. All products are above reorder points.';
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
    else if (query.includes('product') || query.includes('available') || query.includes('have') || query.includes('search') || query.includes('how many')) {
      // Product search 
      if (data.products && data.products.length > 0) {
        response = 'PRODUCTS:\n';
        data.products.forEach((p: any) => {
          response += `• ${p.name} (${p.sku}): ${p.total_quantity} units - ${p.category}\n`;
        });
      } else {
        response = 'No products found.';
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
      return 'No low stock items found. All products are above reorder points.';
    }
    
    let response = 'LOW STOCK ITEMS:\n';
    items.forEach((item: any) => {
      const name = item.name || 'Unknown';
      const qty = item.quantity_on_hand || 0;
      const reorder = item.reorder_point || 0;
      const warehouse = item.warehouse_name || '';
      response += `• ${name}: ${qty} units (Reorder at ${reorder})${warehouse ? ` @ ${warehouse}` : ''}\n`;
    });
    return response;
  }

  if (toolName === 'get_expiring_products') {
    const items = data.items || data;
    if (!items || items.length === 0) {
      return 'No expiring products found.';
    }
    
    let response = 'EXPIRING SOON:\n';
    items.forEach((item: any) => {
      const name = item.name || 'Unknown';
      const qty = item.quantity || 0;
      const expiry = item.expiry_date || 'Unknown';
      const days = item.days_until_expiry || 0;
      const warehouse = item.warehouse_name || '';
      response += `• ${name}: ${qty} units - Expires ${expiry} (${days} days)${warehouse ? ` @ ${warehouse}` : ''}\n`;
    });
    return response;
  }

  if (toolName === 'get_inventory_summary') {
    const totalProducts = data.total_products || 0;
    const totalStock = data.total_stock_quantity || 0;
    const warehouses = data.total_warehouses || 0;
    
    return `INVENTORY SUMMARY:
• Total Products: ${totalProducts}
• Total Warehouses: ${warehouses}
• Total Stock: ${totalStock} units`;
  }

  if (toolName === 'get_warehouse_inventory') {
    const warehouses = data.warehouses || data;
    if (!warehouses || warehouses.length === 0) {
      return 'No warehouse data found.';
    }
    
    let response = 'WAREHOUSE STOCK:\n';
    warehouses.forEach((w: any) => {
      const name = w.name || w.warehouse_name || 'Unknown';
      const qty = w.total_quantity || 0;
      response += `• ${name}: ${qty} units\n`;
    });
    return response;
  }

  if (toolName === 'search_products' || toolName === 'get_inventory_by_product') {
    const products = data.products || data;
    if (!products || products.length === 0) {
      return 'No products found matching your search.';
    }
    
    let response = 'PRODUCTS FOUND:\n';
    products.forEach((p: any) => {
      const name = p.name || 'Unknown';
      const sku = p.sku || '';
      const cat = p.category || '';
      const supplier = p.supplier_name || '';
      const reorder = p.reorder_point || '';
      response += `• ${name} (${sku})\n  Category: ${cat}${supplier ? ` | Supplier: ${supplier}` : ''}${reorder ? ` | Reorder at: ${reorder}` : ''}\n`;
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
    
    const classification = await classifyIntent(userMessage, callOllama);
    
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

    // Format response directly from actual data (avoid hallucination)
    logger.info('Formatting response from actual data...');
    
    let formattedResponse = await formatResponseFromData(toolResults, classification.tool, userMessage);
    
    // If we have data, use it directly. Otherwise try LLM as fallback
    if (!formattedResponse || formattedResponse.includes('No data available')) {
      try {
        const responsePrompt = `${GLOBAL_SYSTEM_PROMPT}

Inventory Data:
${ragContext}

User Question: ${userMessage}

IMPORTANT: Only show data that is explicitly in the inventory data above. Do not invent or infer data.`;

        formattedResponse = await callOllama(responsePrompt, 0.2);
      } catch (llmError) {
        logger.error('LLM call failed', llmError);
        formattedResponse = 'I apologize, but I encountered an issue processing your request. Please try again.';
      }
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

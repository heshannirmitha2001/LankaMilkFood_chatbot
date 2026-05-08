/**
 * Embedding Service
 * 
 * Uses Ollama with nomic-embed-text for semantic embeddings
 * Enables intelligent tool selection and product search
 */

import axios from 'axios';
import logger from '../utils/logger';

const OLLAMA_BASE_URL = process.env.OLLAMA_BASE_URL || 'http://localhost:11434';
const EMBEDDING_MODEL = 'nomic-embed-text';

interface EmbeddingResult {
  success: boolean;
  embedding?: number[];
  error?: string;
}

interface ToolDescription {
  name: string;
  description: string;
  keywords: string[];
  examples: string[];
}

/**
 * Get embedding for text using Ollama
 */
export async function getEmbedding(text: string): Promise<EmbeddingResult> {
  try {
    logger.debug(`Getting embedding for text: ${text.substring(0, 50)}...`);
    
    const response = await axios.post(`${OLLAMA_BASE_URL}/api/embeddings`, {
      model: EMBEDDING_MODEL,
      prompt: text,
    }, { timeout: 300000 }); // 5 minute timeout for embeddings

    if (response.data?.embedding) {
      return {
        success: true,
        embedding: response.data.embedding,
      };
    }

    return { success: false, error: 'No embedding returned' };
  } catch (error: any) {
    logger.error('Error getting embedding', {
      message: error.message,
      code: error.code,
      response: error.response?.status
    });
    return { success: false, error: error.message };
  }
}

/**
 * Calculate cosine similarity between two vectors
 */
export function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length !== b.length) return 0;
  
  let dotProduct = 0;
  let normA = 0;
  let normB = 0;

  for (let i = 0; i < a.length; i++) {
    dotProduct += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }

  if (normA === 0 || normB === 0) return 0;
  
  return dotProduct / (Math.sqrt(normA) * Math.sqrt(normB));
}

/**
 * Pre-defined tool descriptions with keywords and examples
 */
export const TOOL_DESCRIPTIONS: ToolDescription[] = [
  {
    name: 'get_low_stock_items',
    description: 'Find products with low stock levels below reorder points across warehouses',
    keywords: ['low stock', 'reorder', 'reorder point', 'stock alert', 'running low', 'below threshold', 'low inventory', 'stock out', 'depleted'],
    examples: ['show me low stock items', 'what products are running low', 'items below reorder point', 'stock alerts'],
  },
  {
    name: 'get_expiring_products',
    description: 'Find products that are expiring soon or already expired',
    keywords: ['expiring', 'expiry', 'expired', 'shelf life', 'best before', 'days left', 'expiration', 'soon'],
    examples: ['show expiring products', 'what is expiring soon', 'products near expiry', 'expired items'],
  },
  {
    name: 'get_warehouse_inventory',
    description: 'Get inventory status for specific warehouse or all warehouses',
    keywords: ['warehouse', 'warehouses', 'stock level', 'stock levels', 'inventory status', 'warehouse stock', 'location stock'],
    examples: ['show warehouse inventory', 'what is in warehouse', 'stock levels by location', 'warehouse status'],
  },
  {
    name: 'get_inventory_summary',
    description: 'Get high-level overview of entire inventory including totals and alerts',
    keywords: ['summary', 'overview', 'total', 'totals', 'dashboard', 'overall', 'big picture', 'inventory status', 'stats'],
    examples: ['inventory summary', 'overall inventory', 'total stock', 'dashboard overview'],
  },
  {
    name: 'search_products',
    description: 'Search for products by name, SKU, or category',
    keywords: ['search', 'find', 'look for', 'locate', 'where is', 'product', 'item', 'stock for'],
    examples: ['find milk', 'search for yogurt', 'look for cheese', 'where is cheddar'],
  },
  {
    name: 'get_stock_movements',
    description: 'Review recent stock movements including inbound, outbound, and transfers',
    keywords: ['movement', 'movements', 'inbound', 'outbound', 'transfer', 'received', 'shipped', 'recent activity', 'changes'],
    examples: ['recent stock movements', 'what came in', 'what went out', 'stock changes'],
  },
  {
    name: 'get_supplier_information',
    description: 'Get information about suppliers and their contact details',
    keywords: ['supplier', 'suppliers', 'vendor', 'vendors', 'supply', 'who supplies', 'contact'],
    examples: ['show suppliers', 'vendor information', 'who supplies our products', 'supplier contacts'],
  },
  {
    name: 'get_inventory_by_product',
    description: 'Get detailed inventory for a specific product across all warehouses',
    keywords: ['specific product', 'particular item', 'product inventory', 'stock for product'],
    examples: ['low fat milk inventory', 'yoghurt stock', 'cheese availability'],
  },
];

/**
 * Pre-computed embeddings for tools (will be computed on first use)
 */
let toolEmbeddings: Map<string, number[]> = new Map();

/**
 * Initialize tool embeddings
 */
export async function initializeToolEmbeddings(): Promise<void> {
  logger.info('Initializing tool embeddings...');
  
  for (const tool of TOOL_DESCRIPTIONS) {
    const combinedText = `${tool.description} ${tool.keywords.join(' ')} ${tool.examples.join(' ')}`;
    const result = await getEmbedding(combinedText);
    
    if (result.success && result.embedding) {
      toolEmbeddings.set(tool.name, result.embedding);
      logger.info(`Embedded tool: ${tool.name}`);
    } else {
      logger.warn(`Failed to embed tool: ${tool.name}`);
    }
  }
  
  logger.info(`Initialized ${toolEmbeddings.size} tool embeddings`);
}

/**
 * Select the best matching tool based on user query using embeddings
 */
export async function selectTool(userQuery: string): Promise<{
  toolName: string;
  confidence: number;
  toolInput: Record<string, any>;
}> {
  try {
    // Ensure tool embeddings are initialized
    if (toolEmbeddings.size === 0) {
      try {
        await initializeToolEmbeddings();
      } catch (initError) {
        logger.warn('Failed to init embeddings', initError);
      }
    }

    // Extract potential parameters from query
    const extractedParams = extractParameters(userQuery);

    // Get embedding for user query
    const queryResult = await getEmbedding(userQuery);
    
    if (!queryResult.success || !queryResult.embedding) {
      logger.warn('Failed to get query embedding, falling back to keyword matching');
      return fallbackKeywordMatch(userQuery);
    }

    // Compare with all tool embeddings
    let bestMatch = { toolName: '', confidence: -1 };

    for (const tool of TOOL_DESCRIPTIONS) {
      const toolEmbedding = toolEmbeddings.get(tool.name);
      
      if (toolEmbedding) {
        const similarity = cosineSimilarity(queryResult.embedding, toolEmbedding);
        
        // Also check keyword overlap for boost
        const keywordBoost = checkKeywordOverlap(userQuery, tool.keywords);
        const finalScore = (similarity * 0.7) + (keywordBoost * 0.3);
        
        if (finalScore > bestMatch.confidence) {
          bestMatch = { toolName: tool.name, confidence: finalScore };
        }
      }
    }

    logger.info(`Selected tool: ${bestMatch.toolName} (confidence: ${bestMatch.confidence.toFixed(2)})`);

    // If confidence is too low, try keyword fallback
    if (bestMatch.confidence < 0.3) {
      return fallbackKeywordMatch(userQuery);
    }

    return {
      toolName: bestMatch.toolName,
      confidence: bestMatch.confidence,
      toolInput: extractedParams,
    };
  } catch (error: any) {
    logger.error('Error in selectTool', error);
    return fallbackKeywordMatch(userQuery);
  }
}

/**
 * Extract parameters from user query
 */
function extractParameters(query: string): Record<string, any> {
  const params: Record<string, any> = {};
  const lowerQuery = query.toLowerCase();

  // Extract threshold for low stock
  if (lowerQuery.includes('below') || lowerQuery.includes('under')) {
    const numberMatch = query.match(/(\d+)\s*(units?|pieces?|items?)?/i);
    if (numberMatch) {
      params.threshold = parseInt(numberMatch[1]);
    }
  }

  // Extract days for expiring
  const daysMatch = lowerQuery.match(/(\d+)\s*days?/);
  if (daysMatch) {
    params.days_until_expiry = parseInt(daysMatch[1]);
  }

  // Extract search query for products
  if (lowerQuery.includes('search') || lowerQuery.includes('find') || lowerQuery.includes('look for')) {
    const searchTerms = query
      .replace(/search for|find|look for|show me|what is|where is/i, '')
      .trim();
    if (searchTerms) {
      params.query = searchTerms;
    }
  }

  return params;
}

/**
 * Keyword-based fallback for tool selection
 */
function checkKeywordOverlap(query: string, keywords: string[]): number {
  const lowerQuery = query.toLowerCase();
  let matches = 0;
  
  for (const keyword of keywords) {
    if (lowerQuery.includes(keyword.toLowerCase())) {
      matches++;
    }
  }
  
  return Math.min(matches / 3, 1); // Normalize to 0-1
}

/**
 * Fallback keyword-based tool selection
 */
function fallbackKeywordMatch(query: string): { toolName: string; confidence: number; toolInput: Record<string, any> } {
  const lowerQuery = query.toLowerCase();
  const params = extractParameters(query);

  if (lowerQuery.includes('low stock') || lowerQuery.includes('reorder') || lowerQuery.includes('running low')) {
    return { toolName: 'get_low_stock_items', confidence: 0.8, toolInput: params };
  }
  if (lowerQuery.includes('expir')) {
    return { toolName: 'get_expiring_products', confidence: 0.8, toolInput: params };
  }
  if (lowerQuery.includes('warehouse')) {
    return { toolName: 'get_warehouse_inventory', confidence: 0.8, toolInput: params };
  }
  if (lowerQuery.includes('summary') || lowerQuery.includes('overview')) {
    return { toolName: 'get_inventory_summary', confidence: 0.8, toolInput: {} };
  }
  if (lowerQuery.includes('search') || lowerQuery.includes('find') || lowerQuery.includes('look for')) {
    return { toolName: 'search_products', confidence: 0.8, toolInput: params };
  }
  if (lowerQuery.includes('movement') || lowerQuery.includes('inbound') || lowerQuery.includes('outbound')) {
    return { toolName: 'get_stock_movements', confidence: 0.8, toolInput: params };
  }
  if (lowerQuery.includes('supplier')) {
    return { toolName: 'get_supplier_information', confidence: 0.8, toolInput: {} };
  }

  // Default to search if product-related
  return { toolName: 'search_products', confidence: 0.5, toolInput: { query } };
}

/**
 * Search products using embeddings (semantic search)
 */
export async function searchProductsSemantic(searchQuery: string, limit: number = 20): Promise<any[]> {
  const { searchProducts } = await import('./inventoryService');
  
  // First try exact match
  let results = await searchProducts(searchQuery, limit);
  
  // If no results, try broader search
  if (results.length === 0) {
    const words = searchQuery.split(' ').filter(w => w.length > 2);
    if (words.length > 0) {
      results = await searchProducts(words[0], limit);
    }
  }
  
  return results;
}

/**
 * Get embedding for a search query
 */
export async function getQueryEmbedding(query: string): Promise<number[] | null> {
  const result = await getEmbedding(query);
  if (result.success && result.embedding) {
    return result.embedding;
  }
  return null;
}

/**
 * Filter products by semantic similarity using embeddings
 */
export async function filterProductsByEmbedding(
  products: any[], 
  searchQuery: string,
  threshold: number = 0.3
): Promise<any[]> {
  if (!products || products.length === 0) return [];
  if (!searchQuery || searchQuery.trim().length === 0) return products;
  
  // Get embedding for search query
  const queryEmbedding = await getQueryEmbedding(searchQuery.toLowerCase());
  if (!queryEmbedding) return products;
  
  // Get embeddings for all products (name + category)
  const productEmbeddings = await Promise.all(
    products.map(async (product) => {
      const productText = `${product.name} ${product.category || ''}`.toLowerCase();
      const emb = await getQueryEmbedding(productText);
      return { product, embedding: emb };
    })
  );
  
  // Calculate similarities and filter
  const results: { product: any; similarity: number }[] = [];
  
  for (const { product, embedding } of productEmbeddings) {
    if (embedding) {
      const similarity = cosineSimilarity(queryEmbedding, embedding);
      if (similarity >= threshold) {
        results.push({ product, similarity });
      }
    }
  }
  
  // Sort by similarity (highest first)
  results.sort((a, b) => b.similarity - a.similarity);
  
  return results.map(r => r.product);
}
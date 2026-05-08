/**
 * Validation Utilities
 * 
 * Schema validation using Zod
 */

import { z } from 'zod';

// Input validation schemas
export const chatMessageSchema = z.object({
  message: z.string().min(1).max(5000),
  conversationId: z.string().optional(),
});

export const inventoryQuerySchema = z.object({
  productId: z.number().optional(),
  warehouseId: z.number().optional(),
  minStock: z.number().optional(),
  maxStock: z.number().optional(),
});

export const lowStockSchema = z.object({
  warehouseId: z.number().optional(),
  threshold: z.number().default(50),
});

export const expirySchema = z.object({
  daysUntilExpiry: z.number().default(7),
  warehouseId: z.number().optional(),
});

export const authSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
});

export type ChatMessage = z.infer<typeof chatMessageSchema>;
export type InventoryQuery = z.infer<typeof inventoryQuerySchema>;
export type LowStockQuery = z.infer<typeof lowStockSchema>;
export type ExpiryQuery = z.infer<typeof expirySchema>;
export type AuthInput = z.infer<typeof authSchema>;

/**
 * Validate input against schema
 */
export function validateInput<T>(
  schema: z.ZodSchema<T>,
  data: unknown
): T {
  return schema.parse(data);
}

/**
 * Safe validation - returns null on error
 */
export function validateInputSafe<T>(
  schema: z.ZodSchema<T>,
  data: unknown
): T | null {
  try {
    return schema.parse(data);
  } catch (error) {
    return null;
  }
}

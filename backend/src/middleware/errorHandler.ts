/**
 * Global Error Handler Middleware
 */

import { Request, Response, NextFunction } from 'express';
import { ZodError } from 'zod';
import logger from '../utils/logger';
import { AppError } from '../utils/errors';

export interface ErrorResponse {
  status: 'error';
  statusCode: number;
  message: string;
  details?: any;
}

/**
 * Async error wrapper
 */
export function asyncHandler(
  fn: (req: Request, res: Response, next: NextFunction) => Promise<any>
) {
  return (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

/**
 * Global error handler
 */
export function errorHandler(
  error: Error | AppError,
  req: Request,
  res: Response,
  next: NextFunction
): void {
  if (error instanceof ZodError) {
    logger.warn('Validation error', { issues: error.errors });
    res.status(400).json({
      status: 'error',
      statusCode: 400,
      message: 'Validation error',
      details: error.errors,
    } as ErrorResponse);
    return;
  }

  // Log full error details
  if (error instanceof AppError) {
    logger.error(`[${error.statusCode}] ${error.message}`);
  } else {
    logger.error('Unhandled error:', {
      message: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
      type: error instanceof Error ? error.constructor.name : typeof error,
    });
  }

  if (error instanceof AppError) {
    res.status(error.statusCode).json({
      status: 'error',
      statusCode: error.statusCode,
      message: error.message,
    } as ErrorResponse);
  } else {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    logger.error('500 Error:', errorMessage);
    res.status(500).json({
      status: 'error',
      statusCode: 500,
      message: errorMessage,
      error: process.env.NODE_ENV === 'development' && error instanceof Error ? {
        message: error.message,
        stack: error.stack,
      } : undefined,
    } as ErrorResponse);
  }
}

/**
 * 404 Not Found handler
 */
export function notFoundHandler(
  req: Request,
  res: Response
): void {
  res.status(404).json({
    status: 'error',
    statusCode: 404,
    message: `Route ${req.originalUrl} not found`,
  } as ErrorResponse);
}

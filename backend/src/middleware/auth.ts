/**
 * Authentication Middleware
 * 
 * JWT token verification and user authentication
 */

import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import logger from '../utils/logger';
import { UnauthorizedError } from '../utils/errors';

export interface AuthRequest extends Request {
  userId?: string;
  user?: {
    id: string;
    email: string;
    role: string;
  };
}

/**
 * Verify JWT token
 */
export function authenticateToken(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): void {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1]; // Bearer TOKEN

  if (!token) {
    logger.warn('Missing authentication token');
    throw new UnauthorizedError('Authentication token required');
  }

  try {
    const decoded = jwt.verify(
      token,
      process.env.JWT_SECRET || 'your-secret-key'
    ) as any;
    req.userId = decoded.id;
    req.user = decoded;
    next();
  } catch (error) {
    logger.error('Token verification failed', error);
    throw new UnauthorizedError('Invalid or expired token');
  }
}

/**
 * Generate JWT token
 */
export function generateToken(
  id: string,
  email: string,
  role: string = 'user'
): string {
  return jwt.sign(
    { id, email, role },
    process.env.JWT_SECRET || 'your-secret-key',
    { expiresIn: '7d' }
  );
}

/**
 * Role-based authorization middleware
 */
export function authorize(allowedRoles: string[]) {
  return (req: AuthRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      throw new UnauthorizedError('User not authenticated');
    }

    if (!allowedRoles.includes(req.user.role)) {
      throw new UnauthorizedError(
        `User role '${req.user.role}' is not authorized for this operation`
      );
    }

    next();
  };
}

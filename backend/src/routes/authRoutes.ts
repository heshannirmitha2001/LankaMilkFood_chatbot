/**
 * Authentication Route Handler
 * 
 * Handles user registration and login
 */

import { Router, Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import { asyncHandler } from '../middleware/errorHandler';
import { generateToken, AuthRequest, authenticateToken } from '../middleware/auth';
import { validateInput, authSchema } from '../utils/validation';
import logger from '../utils/logger';
import { executeQuerySingle, executeQuery } from '../config/database';
import {
  ValidationError,
  NotFoundError,
  ConflictError,
  UnauthorizedError,
} from '../utils/errors';

const router = Router();

/**
 * POST /api/auth/register
 * Register new user
 */
router.post(
  '/register',
  asyncHandler(async (req: Request, res: Response) => {
    const { email, password } = validateInput(authSchema, req.body);

    logger.info('User registration attempt', { email });

    // Check if user exists
    const existingUser = await executeQuerySingle(
      'SELECT id FROM users WHERE email = $1',
      [email]
    );

    if (existingUser) {
      throw new ConflictError('Email already registered');
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 10);

    // Create user
    const query = `
      INSERT INTO users (email, password_hash, full_name, role)
      VALUES ($1, $2, $3, 'user')
      RETURNING id, email, role
    `;

    const user = await executeQuerySingle(query, [
      email,
      hashedPassword,
      email.split('@')[0],
    ]);

    // Generate token
    const token = generateToken(user.id.toString(), user.email, user.role);

    logger.info('User registered successfully', { email, userId: user.id });

    res.status(201).json({
      status: 'success',
      message: 'User registered successfully',
      user: {
        id: user.id,
        email: user.email,
        role: user.role,
      },
      token,
    });
  })
);

/**
 * POST /api/auth/login
 * Login user
 */
router.post(
  '/login',
  asyncHandler(async (req: Request, res: Response) => {
    const { email, password } = validateInput(authSchema, req.body);

    logger.info('User login attempt', { email });

    // Find user
    const user = await executeQuerySingle(
      'SELECT id, email, password_hash, role FROM users WHERE email = $1',
      [email]
    );

    if (!user) {
      throw new UnauthorizedError('Invalid email or password');
    }

    // Verify password
    const isPasswordValid = await bcrypt.compare(password, user.password_hash);

    if (!isPasswordValid) {
      throw new UnauthorizedError('Invalid email or password');
    }

    // Generate token
    const token = generateToken(user.id.toString(), user.email, user.role);

    logger.info('User logged in successfully', { email, userId: user.id });

    res.json({
      status: 'success',
      message: 'Login successful',
      user: {
        id: user.id,
        email: user.email,
        role: user.role,
      },
      token,
    });
  })
);

/**
 * GET /api/auth/profile
 * Get current user profile
 */
router.get(
  '/profile',
  authenticateToken,
  asyncHandler(async (req: AuthRequest, res: Response) => {
    const userId = req.userId!;

    const user = await executeQuerySingle(
      'SELECT id, email, full_name, role FROM users WHERE id = $1',
      [userId]
    );

    if (!user) {
      throw new NotFoundError('User not found');
    }

    res.json({
      status: 'success',
      user: {
        id: user.id,
        email: user.email,
        fullName: user.full_name,
        role: user.role,
      },
    });
  })
);

/**
 * PUT /api/auth/profile
 * Update user profile
 */
router.put(
  '/profile',
  authenticateToken,
  asyncHandler(async (req: AuthRequest, res: Response) => {
    const userId = req.userId!;
    const { fullName } = req.body;

    const query = `
      UPDATE users
      SET full_name = $1
      WHERE id = $2
      RETURNING id, email, full_name, role
    `;

    const user = await executeQuerySingle(query, [fullName, userId]);

    logger.info('User profile updated', { userId });

    res.json({
      status: 'success',
      message: 'Profile updated successfully',
      user: {
        id: user.id,
        email: user.email,
        fullName: user.full_name,
        role: user.role,
      },
    });
  })
);

export default router;

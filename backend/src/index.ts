/**
 * Main Server Entry Point
 * 
 * Express server configuration and startup
 */

import dotenv from 'dotenv';
dotenv.config();

import express, { Request, Response } from 'express';
import cors from 'cors';
import logger from './utils/logger';
import { verifyConnection } from './config/database';
import {
  errorHandler,
  notFoundHandler,
  asyncHandler,
} from './middleware/errorHandler';
import authRoutes from './routes/authRoutes';
import chatRoutes from './routes/chatRoutes';
import inventoryRoutes from './routes/inventoryRoutes';

// Load environment variables
dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

// ============================================
// MIDDLEWARE
// ============================================

app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ limit: '10mb', extended: true }));

// Logging middleware
app.use((req: Request, res: Response, next) => {
  logger.info(`${req.method} ${req.path}`);
  next();
});

// ============================================
// HEALTH CHECK ENDPOINTS
// ============================================

app.get('/health', (req: Request, res: Response) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
  });
});

app.get('/health/db', 
  asyncHandler(async (req: Request, res: Response) => {
    const isConnected = await verifyConnection();
    res.json({
      status: isConnected ? 'ok' : 'error',
      database: isConnected ? 'connected' : 'disconnected',
    });
  })
);

// ============================================
// API ROUTES
// ============================================

app.use('/api/auth', authRoutes);
app.use('/api/chat', chatRoutes);
app.use('/api/inventory', inventoryRoutes);

// ============================================
// ERROR HANDLING
// ============================================

app.use(notFoundHandler);
app.use(errorHandler);

// ============================================
// SERVER STARTUP
// ============================================

async function startServer() {
  try {
    logger.info('Starting server...');
    
    // Start server first
    const server = app.listen(PORT, () => {
      logger.info(`✅ Server started on port ${PORT}`);
    });

    // Verify database connection asynchronously
    verifyConnection().then(isConnected => {
      if (isConnected) {
        logger.info('✅ Database connection verified');
      } else {
        logger.warn('⚠️ Database connection failed - some features may not work');
      }
    }).catch(() => {
      logger.warn('⚠️ Database connection test failed');
    });

    // Verify Gemini API key
    if (!process.env.GEMINI_API_KEY || process.env.GEMINI_API_KEY === 'your-gemini-api-key-here') {
      logger.warn('⚠️ GEMINI_API_KEY not configured - chat features will not work');
    } else {
      logger.info('✅ Gemini API key configured');
    }
  } catch (error: any) {
    logger.error('❌ Failed to start server:', error.message);
    process.exit(1);
  }
}

// Start if this is the main module
if (require.main === module) {
  startServer();
}

export default app;

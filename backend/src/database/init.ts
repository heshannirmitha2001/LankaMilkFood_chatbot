/**
 * Database Initialization Script
 * 
 * Run with: npm run db:setup
 */

import dotenv from 'dotenv';
dotenv.config();

import { executeQuery } from '../config/database';
import { SQL_SCHEMA } from './schema';
import logger from '../utils/logger';

async function initializeDatabase() {
  try {
    logger.info('Starting database initialization...');
    logger.info(`Database URL: ${process.env.DATABASE_URL ? 'configured' : 'NOT SET'}`);

    // Split schema into individual statements
    const statements = SQL_SCHEMA.split(';')
      .map((stmt: string) => stmt.trim())
      .filter((stmt: string) => stmt.length > 0 && !stmt.startsWith('--'));

    logger.info(`Found ${statements.length} SQL statements to execute`);

    for (const statement of statements) {
      const preview = statement.substring(0, 50).replace(/\n/g, ' ');
      logger.info(`Executing: ${preview}...`);
      await executeQuery(statement);
    }

    logger.info('Database schema initialized successfully!');
    process.exit(0);
  } catch (error: any) {
    console.error('ERROR:', error);
    logger.error('Database initialization failed!');
    if (error.message) logger.error(`Error message: ${error.message}`);
    if (error.code) logger.error(`Error code: ${error.code}`);
    if (error.detail) logger.error(`Error detail: ${error.detail}`);
    process.exit(1);
  }
}

// Run if this is the main module
if (require.main === module) {
  initializeDatabase();
}

export { initializeDatabase };

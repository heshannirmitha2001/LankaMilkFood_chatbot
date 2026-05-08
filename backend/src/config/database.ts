/**
 * Database Configuration
 * 
 * Manages connection to Neon PostgreSQL database
 * Provides connection pooling and error handling
 */

import { Pool, Client } from 'pg';
import logger from '../utils/logger';

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  max: 20,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 10000,  // Increased from 2000
});

// Handle pool errors
pool.on('error', (err) => {
  logger.error('Unexpected error on idle client', err);
  process.exit(-1);
});

pool.on('connect', () => {
  logger.info('New connection established to database');
});

/**
 * Execute query with connection pooling
 */
export async function executeQuery(
  query: string,
  values?: any[]
): Promise<any> {
  const client = await pool.connect();
  try {
    logger.debug(`Executing query: ${query}`);
    const result = await client.query(query, values);
    return result.rows;
  } catch (error: any) {
    logger.error('Database query error', {
      message: error.message,
      code: error.code,
      detail: error.detail,
    });
    throw error;
  } finally {
    client.release();
  }
}

/**
 * Execute single row query
 */
export async function executeQuerySingle(
  query: string,
  values?: any[]
): Promise<any> {
  const results = await executeQuery(query, values);
  return results.length > 0 ? results[0] : null;
}

/**
 * Execute transaction
 */
export async function executeTransaction(
  callback: (client: Client) => Promise<any>
): Promise<any> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await callback(client as any);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    logger.error('Transaction error', error);
    throw error;
  } finally {
    client.release();
  }
}

/**
 * Get database connection pool
 */
export function getPool(): Pool {
  return pool;
}

/**
 * Verify database connection
 */
export async function verifyConnection(): Promise<boolean> {
  try {
    logger.info('Attempting database connection...');
    const result = await executeQuery('SELECT NOW()');
    logger.info('Database connection verified successfully');
    return result.length > 0;
  } catch (error: any) {
    logger.error('Failed to verify database connection!');
    if (error.message) logger.error(`Details: ${error.message}`);
    if (error.code) logger.error(`Error code: ${error.code}`);
    return false;
  }
}

export default pool;

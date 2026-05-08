import dotenv from 'dotenv';
dotenv.config();

import { Pool } from 'pg';

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  connectionTimeoutMillis: 5000,
});

async function testConnection() {
  try {
    console.log('Testing database connection...');
    console.log(`URL: ${process.env.DATABASE_URL?.substring(0, 50)}...`);
    
    const client = await pool.connect();
    const result = await client.query('SELECT NOW()');
    console.log('✅ Connection successful!');
    console.log('Current database time:', result.rows[0]);
    client.release();
    process.exit(0);
  } catch (error: any) {
    console.error('❌ Connection failed!');
    console.error('Error:', error.message);
    if (error.code) console.error('Code:', error.code);
    process.exit(1);
  }
}

testConnection();

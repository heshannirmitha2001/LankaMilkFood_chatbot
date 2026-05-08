/**
 * Database Seed Script
 * 
 * Run with: npm run db:seed
 */

import dotenv from 'dotenv';
dotenv.config();

import { executeQuery } from '../config/database';
import logger from '../utils/logger';
import bcrypt from 'bcryptjs';

/**
 * Sample seed data for development
 */
export const SEED_DATA = `
-- Insert sample warehouses
INSERT INTO warehouses (name, location, capacity, city, country, manager_name, contact_phone) VALUES
('Colombo Main Warehouse', 'Port City, Colombo', 50000, 'Colombo', 'Sri Lanka', 'Kasun Perera', '0112345678'),
('Kandy Distribution Center', 'Kandy Central', 30000, 'Kandy', 'Sri Lanka', 'Priya Jayawardene', '0812234567'),
('Galle Regional Hub', 'Galle Main Street', 20000, 'Galle', 'Sri Lanka', 'Ravi Senevirathne', '0912123456')
ON CONFLICT DO NOTHING;

-- Insert sample suppliers
INSERT INTO suppliers (name, contact_person, email, phone, address, city, country, payment_terms) VALUES
('Lanka Dairy Suppliers Ltd', 'Chaminda Silva', 'chaminda@lankadairy.lk', '0112567890', '123 Industrial Zone', 'Colombo', 'Sri Lanka', 'Net 30'),
('Fresh Farm Cooperatives', 'Anushka Herath', 'anushka@freshfarm.lk', '0812345678', '456 Rural Road', 'Kandy', 'Sri Lanka', 'Net 45'),
('Premium Milk Producers', 'Dilip Kumar', 'dilip@premiummilk.lk', '0912234567', '789 Farm Estate', 'Matara', 'Sri Lanka', 'Net 60')
ON CONFLICT DO NOTHING;

-- Insert sample products
INSERT INTO products (name, sku, description, category, unit_of_measure, reorder_point, reorder_quantity, supplier_id) VALUES
('Whole Milk 1L', 'SKU-001', 'Fresh whole milk in 1 liter pack', 'Fresh Milk', 'Liter', 500, 2000, 1),
('Low Fat Milk 1L', 'SKU-002', 'Low fat milk in 1 liter pack', 'Fresh Milk', 'Liter', 400, 1500, 1),
('Flavored Yogurt 500ml', 'SKU-003', 'Mixed berry flavored yogurt', 'Dairy Products', 'Bottle', 300, 1000, 2),
('Cheese Block 500g', 'SKU-004', 'Premium cheddar cheese', 'Cheese', 'Pack', 200, 800, 3),
('Butter 200g', 'SKU-005', 'Pure butter sticks', 'Butter', 'Pack', 250, 1000, 1),
('Milk Powder 400g', 'SKU-006', 'Instant milk powder', 'Powder', 'Container', 350, 1200, 2)
ON CONFLICT DO NOTHING;

-- Insert sample inventory
INSERT INTO inventory (product_id, warehouse_id, quantity_on_hand, quantity_reserved, last_counted_date) VALUES
(1, 1, 2500, 500, NOW()),
(1, 2, 1800, 200, NOW()),
(2, 1, 1500, 300, NOW()),
(2, 3, 900, 100, NOW()),
(3, 1, 600, 100, NOW()),
(3, 2, 400, 50, NOW()),
(4, 2, 350, 50, NOW()),
(4, 3, 280, 30, NOW()),
(5, 1, 800, 100, NOW()),
(5, 3, 450, 50, NOW()),
(6, 2, 1200, 200, NOW()),
(6, 3, 800, 100, NOW())
ON CONFLICT DO NOTHING;

-- Insert sample stock movements
INSERT INTO stock_movements (product_id, warehouse_id, movement_type, quantity, reference_number, notes, created_by) VALUES
(1, 1, 'INBOUND', 1000, 'PO-2026-001', 'Stock replenishment from supplier', 1),
(1, 2, 'OUTBOUND', 200, 'SO-2026-001', 'Retail distribution', 1),
(2, 1, 'INBOUND', 800, 'PO-2026-002', 'Monthly supply order', 1),
(3, 1, 'OUTBOUND', 150, 'SO-2026-002', 'Cafe supply', 1),
(4, 2, 'INBOUND', 500, 'PO-2026-003', 'Cheese restock', 1),
(5, 1, 'OUTBOUND', 100, 'SO-2026-003', 'Restaurant supply', 1)
ON CONFLICT DO NOTHING;

-- Insert sample expiry tracking
INSERT INTO expiry_tracking (product_id, warehouse_id, batch_number, manufacturing_date, expiry_date, quantity) VALUES
(1, 1, 'BATCH-001', '2026-04-01', '2026-05-15', 1000),
(1, 2, 'BATCH-002', '2026-04-05', '2026-05-20', 800),
(3, 1, 'BATCH-003', '2026-03-15', '2026-06-15', 300),
(3, 2, 'BATCH-004', '2026-03-20', '2026-06-20', 200),
(6, 2, 'BATCH-005', '2026-02-01', '2026-08-01', 600),
(6, 3, 'BATCH-006', '2026-02-15', '2026-08-15', 400)
ON CONFLICT DO NOTHING;
`;

async function seedDatabase() {
  try {
    logger.info('Starting database seeding...');

    // Hash demo passwords
    const demoHash = await bcrypt.hash('demo123456', 10);
    const adminHash = await bcrypt.hash('admin123456', 10);

    // Insert demo users with proper password hashes
    await executeQuery(
      `INSERT INTO users (email, password_hash, full_name, role) VALUES 
       ($1, $2, $3, $4),
       ($5, $6, $7, $8),
       ($9, $10, $11, $12)
      ON CONFLICT DO NOTHING`,
      [
        'user@lankamail.com', demoHash, 'Demo User', 'user',
        'manager@lankamail.com', demoHash, 'Manager User', 'manager',
        'admin@lankamail.com', adminHash, 'Admin User', 'admin',
      ]
    );

    logger.info('Demo users inserted');

    // Split seed data and execute
    const statements = SEED_DATA.split(';')
      .map(stmt => stmt.trim())
      .filter(stmt => stmt.length > 0 && !stmt.startsWith('--'));

    for (const statement of statements) {
      try {
        logger.debug(`Executing seed statement: ${statement.substring(0, 50)}...`);
        await executeQuery(statement);
      } catch (error: any) {
        // Ignore conflicts
        if (!error.message.includes('already exists')) {
          logger.warn(`Seed statement failed (might be expected):`, error.message);
        }
      }
    }

    logger.info('Database seeded successfully!');
    process.exit(0);
  } catch (error) {
    logger.error('Database seeding failed:', error);
    process.exit(1);
  }
}

// Run if this is the main module
if (require.main === module) {
  seedDatabase();
}

export { seedDatabase };

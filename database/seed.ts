/**
 * Database Seed Data
 * 
 * Sample data for Lanka Milk Foods inventory system
 */

export const SEED_DATA = `
-- ============================================
-- INSERT USERS
-- ============================================
INSERT INTO users (email, password_hash, full_name, role) VALUES
('admin@lankamail.com', '$2a$10$xZj8...', 'Admin User', 'admin'),
('manager@lankamail.com', '$2a$10$xZj8...', 'Manager User', 'manager'),
('user@lankamail.com', '$2a$10$xZj8...', 'Regular User', 'user')
ON CONFLICT DO NOTHING;

-- ============================================
-- INSERT WAREHOUSES
-- ============================================
INSERT INTO warehouses (name, location, capacity, city, country, manager_name, contact_phone) VALUES
('Colombo Main Warehouse', 'Industrial Zone, Colombo', 500000, 'Colombo', 'Sri Lanka', 'Rajesh Kumar', '+94112345678'),
('Galle Distribution Center', 'Port Area, Galle', 300000, 'Galle', 'Sri Lanka', 'Anita Silva', '+94912345678'),
('Kandy Regional Depot', 'Central Highlands, Kandy', 200000, 'Kandy', 'Sri Lanka', 'Deepak Wijesinghe', '+94812345678')
ON CONFLICT DO NOTHING;

-- ============================================
-- INSERT SUPPLIERS
-- ============================================
INSERT INTO suppliers (name, contact_person, email, phone, city, country, payment_terms) VALUES
('Fresh Dairy Farms', 'Kumar Perera', 'kumar@freshdairy.lk', '+94702345678', 'Colombo', 'Sri Lanka', 'Net 30'),
('Pasture Land Cooperative', 'Anjali Nair', 'anjali@pasture.lk', '+94712345678', 'Galle', 'Sri Lanka', 'Net 15'),
('Premium Milk Sources', 'Marcus Johnson', 'marcus@premium.co.uk', '+44201234567', 'London', 'UK', 'Net 45')
ON CONFLICT DO NOTHING;

-- ============================================
-- INSERT PRODUCTS
-- ============================================
INSERT INTO products (name, sku, description, category, unit_of_measure, reorder_point, reorder_quantity, supplier_id) VALUES
('Fresh Milk 1L', 'MILK-001', 'Pasteurized fresh milk 1 liter', 'Liquid Milk', 'Liters', 500, 2000, 1),
('Milk Powder 500g', 'POWDER-001', 'Instant milk powder 500g pack', 'Powder', 'Packs', 200, 1000, 2),
('Yogurt Plain 400g', 'YOGURT-001', 'Plain unsweetened yogurt', 'Yogurt', 'Cups', 300, 1500, 1),
('Cheese Block 250g', 'CHEESE-001', 'Cheddar cheese block', 'Cheese', 'Blocks', 100, 500, 1),
('Butter 200g', 'BUTTER-001', 'Fresh salted butter', 'Butter', 'Packs', 150, 750, 2),
('Condensed Milk 397g', 'COND-001', 'Sweetened condensed milk', 'Condensed', 'Cans', 400, 2000, 1)
ON CONFLICT DO NOTHING;

-- ============================================
-- INSERT INVENTORY
-- ============================================
INSERT INTO inventory (product_id, warehouse_id, quantity_on_hand, quantity_reserved) VALUES
(1, 1, 5000, 500),
(1, 2, 3000, 200),
(2, 1, 1500, 100),
(2, 3, 2000, 150),
(3, 1, 4000, 300),
(3, 2, 2500, 200),
(4, 1, 800, 50),
(4, 3, 600, 40),
(5, 1, 1200, 100),
(5, 2, 900, 50),
(6, 1, 3500, 200),
(6, 3, 2800, 150)
ON CONFLICT DO NOTHING;

-- ============================================
-- INSERT EXPIRY TRACKING
-- ============================================
INSERT INTO expiry_tracking (product_id, warehouse_id, batch_number, manufacturing_date, expiry_date, quantity) VALUES
(1, 1, 'BATCH-001', CURRENT_DATE - 10, CURRENT_DATE + 20, 5000),
(1, 2, 'BATCH-002', CURRENT_DATE - 5, CURRENT_DATE + 25, 3000),
(2, 1, 'BATCH-003', CURRENT_DATE - 30, CURRENT_DATE + 330, 1500),
(3, 1, 'BATCH-004', CURRENT_DATE - 2, CURRENT_DATE + 8, 4000),
(3, 2, 'BATCH-005', CURRENT_DATE - 1, CURRENT_DATE + 13, 2500),
(6, 1, 'BATCH-006', CURRENT_DATE - 60, CURRENT_DATE + 540, 3500)
ON CONFLICT DO NOTHING;

-- ============================================
-- INSERT STOCK MOVEMENTS (Recent)
-- ============================================
INSERT INTO stock_movements (product_id, warehouse_id, movement_type, quantity, reference_number, notes, created_by) VALUES
(1, 1, 'INBOUND', 1000, 'INV-2026-001', 'Delivery from Fresh Dairy Farms', 1),
(2, 1, 'OUTBOUND', 200, 'ORD-2026-001', 'Order fulfillment', 2),
(3, 2, 'TRANSFER', 500, 'TRF-2026-001', 'Transfer from Colombo to Galle', 1),
(4, 1, 'INBOUND', 300, 'INV-2026-002', 'Delivery from supplier', 1),
(5, 3, 'OUTBOUND', 150, 'ORD-2026-002', 'Sale order', 2);
`;

# API Reference - Lanka Milk Foods Chatbot

## Base URL
```
http://localhost:3000/api
```

All requests must include JWT token in Authorization header:
```
Authorization: Bearer <token>
```

## Response Format

All API responses follow this format:

```json
{
  "status": "success|error",
  "data": {},
  "message": "Optional message"
}
```

---

## Authentication Endpoints

### POST /auth/register
Register a new user.

**Request:**
```json
{
  "email": "user@example.com",
  "password": "securepassword123"
}
```

**Response:**
```json
{
  "status": "success",
  "message": "User registered successfully",
  "user": {
    "id": 1,
    "email": "user@example.com",
    "role": "user"
  },
  "token": "eyJhbGciOiJIUzI1NiIs..."
}
```

---

### POST /auth/login
Login user.

**Request:**
```json
{
  "email": "user@example.com",
  "password": "securepassword123"
}
```

**Response:**
```json
{
  "status": "success",
  "message": "Login successful",
  "user": {
    "id": 1,
    "email": "user@example.com",
    "role": "user"
  },
  "token": "eyJhbGciOiJIUzI1NiIs..."
}
```

---

### GET /auth/profile
Get current user profile.

**Headers:** JWT required

**Response:**
```json
{
  "status": "success",
  "user": {
    "id": 1,
    "email": "user@example.com",
    "fullName": "John Doe",
    "role": "user"
  }
}
```

---

### PUT /auth/profile
Update user profile.

**Headers:** JWT required

**Request:**
```json
{
  "fullName": "Jane Doe"
}
```

**Response:**
```json
{
  "status": "success",
  "message": "Profile updated successfully",
  "user": {
    "id": 1,
    "email": "user@example.com",
    "fullName": "Jane Doe",
    "role": "user"
  }
}
```

---

## Chat Endpoints

### POST /chat/message
Send a message and get AI response.

**Headers:** JWT required

**Request:**
```json
{
  "message": "Which products are low in stock?",
  "conversationId": "optional-uuid"
}
```

**Response:**
```json
{
  "status": "success",
  "conversationId": "550e8400-e29b-41d4-a716-446655440000",
  "message": {
    "role": "assistant",
    "content": "Based on current inventory, we have 12 products below reorder point...",
    "toolCalls": [
      {
        "toolName": "get_low_stock_items",
        "input": { "threshold": 50 },
        "result": { "count": 12, "items": [...] }
      }
    ]
  }
}
```

---

### GET /chat/conversations
Get user's conversations.

**Headers:** JWT required

**Response:**
```json
{
  "status": "success",
  "conversations": [
    {
      "id": "550e8400-e29b-41d4-a716-446655440000",
      "userId": 1,
      "title": "Stock Check",
      "createdAt": "2024-01-15T10:30:00Z",
      "updatedAt": "2024-01-15T10:30:00Z"
    }
  ]
}
```

---

### GET /chat/conversations/:conversationId
Get specific conversation with messages.

**Headers:** JWT required

**Response:**
```json
{
  "status": "success",
  "conversation": {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "userId": 1,
    "title": "Stock Check",
    "createdAt": "2024-01-15T10:30:00Z",
    "updatedAt": "2024-01-15T10:30:00Z"
  },
  "messages": [
    {
      "id": "msg-001",
      "role": "user",
      "content": "Which products are low in stock?",
      "createdAt": "2024-01-15T10:30:00Z"
    },
    {
      "id": "msg-002",
      "role": "assistant",
      "content": "We have 12 products below reorder point...",
      "createdAt": "2024-01-15T10:31:00Z"
    }
  ]
}
```

---

### PUT /chat/conversations/:conversationId
Update conversation title.

**Headers:** JWT required

**Request:**
```json
{
  "title": "New Title"
}
```

**Response:**
```json
{
  "status": "success",
  "conversation": {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "userId": 1,
    "title": "New Title",
    "createdAt": "2024-01-15T10:30:00Z",
    "updatedAt": "2024-01-15T10:35:00Z"
  }
}
```

---

### DELETE /chat/conversations/:conversationId
Delete conversation.

**Headers:** JWT required

**Response:**
```json
{
  "status": "success",
  "message": "Conversation deleted"
}
```

---

## Inventory Endpoints

### GET /inventory/summary
Get inventory summary.

**Headers:** JWT required

**Response:**
```json
{
  "status": "success",
  "data": {
    "total_products": 6,
    "total_warehouses": 3,
    "total_stock_quantity": 20000,
    "total_available_quantity": 19500,
    "low_stock_items": 2,
    "expired_items": 0,
    "expiring_soon_items": 3
  }
}
```

---

### GET /inventory/low-stock
Get low stock items.

**Headers:** JWT required

**Query Parameters:**
- `threshold` (number, optional): Stock threshold. Default: 50
- `warehouseId` (number, optional): Filter by warehouse

**Response:**
```json
{
  "status": "success",
  "count": 2,
  "data": [
    {
      "id": 1,
      "name": "Milk Powder 500g",
      "sku": "POWDER-001",
      "category": "Powder",
      "reorder_point": 200,
      "warehouse_id": 1,
      "warehouse_name": "Colombo Main",
      "warehouse_city": "Colombo",
      "quantity_on_hand": 45,
      "quantity_available": 40,
      "shortage_amount": 155,
      "supplier_name": "Fresh Dairy",
      "supplier_phone": "+94702345678"
    }
  ]
}
```

---

### GET /inventory/expiring
Get expiring products.

**Headers:** JWT required

**Query Parameters:**
- `days` (number, optional): Days until expiry. Default: 7
- `warehouseId` (number, optional): Filter by warehouse

**Response:**
```json
{
  "status": "success",
  "count": 1,
  "days_threshold": 7,
  "data": [
    {
      "id": 1,
      "product_id": 3,
      "name": "Yogurt Plain 400g",
      "sku": "YOGURT-001",
      "category": "Yogurt",
      "warehouse_id": 2,
      "warehouse_name": "Galle Distribution",
      "warehouse_city": "Galle",
      "batch_number": "BATCH-005",
      "manufacturing_date": "2024-01-08",
      "expiry_date": "2024-01-22",
      "quantity": 2500,
      "days_until_expiry": 7,
      "is_expired": false
    }
  ]
}
```

---

### GET /inventory/warehouses
Get warehouse inventory.

**Headers:** JWT required

**Query Parameters:**
- `warehouseId` (number, optional): Get specific warehouse

**Response (All Warehouses):**
```json
{
  "status": "success",
  "count": 3,
  "data": [
    {
      "id": 1,
      "name": "Colombo Main Warehouse",
      "location": "Industrial Zone, Colombo",
      "city": "Colombo",
      "capacity": 500000,
      "total_product_types": 6,
      "total_quantity": 10500,
      "total_available": 10200,
      "low_stock_count": 1
    }
  ]
}
```

---

### GET /inventory/products/:productId
Get inventory by product.

**Headers:** JWT required

**Response:**
```json
{
  "status": "success",
  "count": 2,
  "data": [
    {
      "id": 1,
      "name": "Fresh Milk 1L",
      "sku": "MILK-001",
      "category": "Liquid Milk",
      "warehouse_id": 1,
      "warehouse_name": "Colombo Main",
      "warehouse_city": "Colombo",
      "quantity_on_hand": 5000,
      "quantity_reserved": 500,
      "quantity_available": 4500,
      "last_movement_date": "2024-01-15T08:00:00Z",
      "reorder_point": 500
    }
  ]
}
```

---

### GET /inventory/search
Search products.

**Headers:** JWT required

**Query Parameters:**
- `q` (string, required): Search query (name, SKU, or category)

**Response:**
```json
{
  "status": "success",
  "count": 2,
  "data": [
    {
      "id": 1,
      "name": "Fresh Milk 1L",
      "sku": "MILK-001",
      "category": "Liquid Milk",
      "unit_of_measure": "Liters",
      "reorder_point": 500,
      "supplier_name": "Fresh Dairy Farms"
    }
  ]
}
```

---

### GET /inventory/movements
Get stock movements.

**Headers:** JWT required

**Query Parameters:**
- `productId` (number, optional): Filter by product
- `warehouseId` (number, optional): Filter by warehouse
- `days` (number, optional): Look back period. Default: 30

**Response:**
```json
{
  "status": "success",
  "count": 5,
  "period_days": 30,
  "data": [
    {
      "id": 1,
      "movement_type": "INBOUND",
      "quantity": 1000,
      "reference_number": "INV-2026-001",
      "notes": "Delivery from supplier",
      "product_name": "Fresh Milk 1L",
      "product_sku": "MILK-001",
      "warehouse_name": "Colombo Main",
      "warehouse_city": "Colombo",
      "created_by_name": "Admin User",
      "created_at": "2024-01-15T08:00:00Z"
    }
  ]
}
```

---

### GET /inventory/suppliers
Get supplier information.

**Headers:** JWT required

**Query Parameters:**
- `supplierId` (number, optional): Get specific supplier

**Response:**
```json
{
  "status": "success",
  "count": 3,
  "data": [
    {
      "id": 1,
      "name": "Fresh Dairy Farms",
      "contact_person": "Kumar Perera",
      "email": "kumar@freshdairy.lk",
      "phone": "+94702345678",
      "city": "Colombo",
      "country": "Sri Lanka",
      "payment_terms": "Net 30",
      "products_supplied": 3
    }
  ]
}
```

---

## Error Responses

### 400 Bad Request
```json
{
  "status": "error",
  "statusCode": 400,
  "message": "Invalid input data"
}
```

### 401 Unauthorized
```json
{
  "status": "error",
  "statusCode": 401,
  "message": "Invalid or expired token"
}
```

### 403 Forbidden
```json
{
  "status": "error",
  "statusCode": 403,
  "message": "Not authorized to access this resource"
}
```

### 404 Not Found
```json
{
  "status": "error",
  "statusCode": 404,
  "message": "Resource not found"
}
```

### 500 Internal Server Error
```json
{
  "status": "error",
  "statusCode": 500,
  "message": "Internal server error"
}
```

---

## Rate Limiting

(Future implementation)
- 100 requests per minute per user
- 10 AI chat messages per minute per user
- 429 Too Many Requests response when exceeded

---

## Authentication

All authenticated endpoints require:
```
Authorization: Bearer <jwt_token>
```

Token obtained from login/register endpoint.
Token expiration: 7 days.

---

## Example Usage

### 1. Register and Login
```bash
curl -X POST http://localhost:3000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"email":"user@example.com","password":"securepass123"}'
```

### 2. Send Chat Message
```bash
curl -X POST http://localhost:3000/api/chat/message \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <token>" \
  -d '{"message":"Which products are low in stock?"}'
```

### 3. Get Inventory Summary
```bash
curl -X GET http://localhost:3000/api/inventory/summary \
  -H "Authorization: Bearer <token>"
```

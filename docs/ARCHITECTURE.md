# Lanka Milk Foods Chatbot - Architecture Documentation

## System Architecture Overview

```
┌─────────────────────────────────────────────────────────────┐
│                       USER LAYER                             │
│                   (React Frontend)                           │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────────┐   │
│  │ Chat         │  │ Inventory    │  │ Dashboard        │   │
│  │ Interface    │  │ Dashboard    │  │ Analytics        │   │
│  └──────┬───────┘  └──────┬───────┘  └────────┬─────────┘   │
└─────────┼──────────────────┼──────────────────┼──────────────┘
          │                  │                  │
          │  HTTP REST API (JWT Authenticated)  │
          └──────────────────┼──────────────────┘
                             │
┌────────────────────────────┼────────────────────────────────┐
│                     API LAYER                               │
│                  (Express.js)                               │
│  ┌─────────────────────────────────────────────────┐       │
│  │  Routes: /auth, /chat, /inventory              │       │
│  │  Middleware: Auth, Error Handling, Validation  │       │
│  └──────────────────────┬──────────────────────────┘       │
└─────────────────────────┼─────────────────────────────────┘
                          │
┌─────────────────────────┼─────────────────────────────────┐
│                  AI LAYER                                  │
│           (LangGraph + Gemini Integration)                │
│  ┌─────────────────────────────────────────────┐         │
│  │   1. Intent Analysis (Gemini)               │         │
│  │   2. Tool Selection & Execution             │         │
│  │   3. Context Filtering & Validation         │         │
│  │   4. RAG Prompt Construction                │         │
│  │   5. Response Generation (Gemini)           │         │
│  │   6. Conversation Memory Management         │         │
│  └──────────────────────┬──────────────────────┘         │
└─────────────────────────┼──────────────────────────────────┘
                          │
        ┌─────────────────┴─────────────────┐
        │                                   │
┌───────▼────────┐             ┌──────────▼──────────┐
│  TOOL LAYER    │             │  DATABASE LAYER    │
│  (8 Tools)     │             │  (Service Layer)   │
│  ────────────  │             │  ──────────────    │
│ • Low Stock    │             │ • Retrieval Ops    │
│ • Inventory    │             │ • Validation       │
│ • Expiring     │             │ • Business Logic   │
│ • Warehouse    │             │ • SQL Prevention   │
│ • Summary      │             │ • Security         │
│ • Search       │             │ • Connection Pool  │
│ • Movements    │             │ • Error Handling   │
│ • Suppliers    │             │                    │
└────────┬───────┘             └──────────┬─────────┘
         │                                │
         └────────────────┬───────────────┘
                          │
               ┌──────────▼──────────┐
               │    NEON PostgreSQL   │
               │     Database         │
               │ ─────────────────    │
               │ • Products           │
               │ • Inventory          │
               │ • Warehouses         │
               │ • Stock Movements    │
               │ • Expiry Tracking    │
               │ • Suppliers          │
               │ • Users              │
               │ • Conversations      │
               │ • Messages           │
               └──────────────────────┘
```

## Data Flow - Example: "Which products are low in stock?"

```
1. USER SENDS MESSAGE
   └─> Chat Interface Component
       └─> sendMessage(message)

2. API REQUEST
   └─> POST /api/chat/message
       └─> JWT Authentication
           └─> Validate Input

3. AI PROCESSING
   └─> runInventoryAgent(userMessage, history)
       └─> Send to Gemini with system prompt
           └─> Gemini analyzes intent
               └─> Identifies need: "get_low_stock_items"
                   └─> Executes tool call

4. TOOL EXECUTION
   └─> get_low_stock_items({ threshold: 50 })
       └─> Calls inventory service
           └─> Executes parameterized SQL query
               └─> Returns: [{id, name, quantity, warehouse...}]

5. RAG CONTEXT CREATION
   └─> Format retrieved data
       └─> Create RAG context string
           └─> Include all relevant inventory data

6. RESPONSE GENERATION
   └─> Send context back to Gemini
       └─> Gemini generates natural response
           └─> "We have 12 products below reorder point..."
               └─> Based ONLY on retrieved data

7. RETURN TO CLIENT
   └─> Response with message + toolCalls metadata
       └─> Frontend renders response
           └─> User sees answer

8. PERSISTENCE
   └─> Save to conversation history
       └─> Store message in database
           └─> Maintain conversation context
```

## Security Architecture

```
┌─────────────────────────────────────┐
│     CLIENT REQUEST                   │
└────────────┬────────────────────────┘
             │
             ▼
┌──────────────────────────────────┐
│  CORS VALIDATION                 │
│  (Origin check)                  │
└────────────┬─────────────────────┘
             │
             ▼
┌──────────────────────────────────┐
│  JWT AUTHENTICATION              │
│  (Token verification)            │
└────────────┬─────────────────────┘
             │
             ▼
┌──────────────────────────────────┐
│  INPUT VALIDATION                │
│  (Zod schemas)                   │
└────────────┬─────────────────────┘
             │
             ▼
┌──────────────────────────────────┐
│  AUTHORIZATION CHECK             │
│  (Role-based access)             │
└────────────┬─────────────────────┘
             │
             ▼
┌──────────────────────────────────┐
│  PARAMETERIZED QUERIES           │
│  (SQL Injection prevention)       │
└────────────┬─────────────────────┘
             │
             ▼
┌──────────────────────────────────┐
│  SERVICE LAYER EXECUTION         │
│  (Business logic)                │
└────────────┬─────────────────────┘
             │
             ▼
┌──────────────────────────────────┐
│  DATABASE TRANSACTION            │
│  (ACID compliance)               │
└────────────┬─────────────────────┘
             │
             ▼
┌──────────────────────────────────┐
│  RESPONSE FILTERING              │
│  (Error messages safe)           │
└────────────┬─────────────────────┘
             │
             ▼
┌──────────────────────────────────┐
│  AUDIT LOGGING                   │
│  (Track operations)              │
└──────────────────────────────────┘
```

## Tool Execution Flow

```
REQUEST WITH INTENT
        │
        ▼
┌──────────────────────────────┐
│ Gemini Intent Analysis       │
│ (Identifies required tools)  │
└──────────────┬───────────────┘
               │
        ┌──────┴──────┐
        │             │
        ▼             ▼
   Tool 1 Call   Tool 2 Call
        │             │
        └──────┬──────┘
               │
               ▼
    ┌────────────────────────┐
    │ Execute Tools in       │
    │ Inventory Service      │
    │ (With Validation)      │
    └────────┬───────────────┘
             │
        ┌────┴────┬────┬────┐
        │         │    │    │
        ▼         ▼    ▼    ▼
    Result1  Result2 Result3...
        │         │    │    │
        └────┬────┴────┴────┘
             │
             ▼
    ┌────────────────────────┐
    │ Aggregate Results      │
    │ Filter & Format        │
    │ Create RAG Context     │
    └────────┬───────────────┘
             │
             ▼
    ┌────────────────────────┐
    │ Send to Gemini with    │
    │ Context & Instructions │
    └────────┬───────────────┘
             │
             ▼
    ┌────────────────────────┐
    │ Gemini Generates       │
    │ Natural Response       │
    │ (Only using data)      │
    └────────┬───────────────┘
             │
             ▼
    FINAL USER RESPONSE
```

## Database Schema Relationships

```
┌──────────────┐
│   USERS      │
│ ────────────│
│ • id (PK)    │
│ • email      │
│ • password   │
│ • role       │
└────┬─────────┘
     │ 1
     │
     ├─────────────────────────────┐
     │                             │
     │ n                           │ n
     ▼                             ▼
┌────────────────┐    ┌──────────────────────┐
│ CONVERSATIONS  │    │  ALERTS              │
│ ───────────── │    │  ────────────────── │
│ • id (PK)      │    │  • id (PK)           │
│ • user_id (FK) │    │  • product_id (FK)   │
│ • title        │    │  • warehouse_id (FK) │
└────┬───────────┘    └──────────────────────┘
     │ 1                        △ n
     │ n                        │
     └──┐                      │
        │                      │
     ┌──▼─────────┐     ┌──────┴────┐
     │  MESSAGES  │     │ INVENTORY │◄──┐
     │ ──────────│     │ ─────────│   │
     │ • id (PK)  │     │ • id (PK)│   │ 1
     │ • conv_id  │     │ • prod_id├───┘
     │ • role     │     │ • wareh..│
     │ • content  │     └──┬───────┘
     └───────────┘        │ n
                          │
              ┌───────────┴─────────────┬────────────┐
              │                         │            │
              ▼ n                     n │            │ n
        ┌──────────────┐   ┌────────────▼──┐  ┌─────▼──────┐
        │  PRODUCTS    │   │ WAREHOUSES     │  │ SUPPLIERS  │
        │ ──────────── │   │ ──────────────│  │ ──────────│
        │ • id (PK)    │   │ • id (PK)      │  │ • id (PK)  │
        │ • name       │   │ • name         │  │ • name     │
        │ • sku        │   │ • location     │  │ • contact  │
        │ • supplier.. │   │ • capacity     │  │ • terms    │
        └──┬──────────┬┘   └────────────────┘  └────────────┘
           │ n       │ n
           │         │
    ┌──────▼─┐  ┌────▼──────────┐
    │  STOCK │  │ EXPIRY_       │
    │MOVEMENTS  TRACKING        │
    │ ──────── │ ───────────── │
    │ • id (PK)│ • id (PK)     │
    │ • prod_id│ • product..   │
    │ • type   │ • batch_no    │
    │ • qty    │ • expiry_date │
    └──────────┘ └───────────── ┘
```

## Deployment Considerations

### Development Environment
- Local PostgreSQL or Neon free tier
- `.env` with test API keys
- Hot reload enabled
- Detailed logging

### Production Environment
- Neon PostgreSQL with backups
- Environment secrets management (GitHub Secrets, etc.)
- Rate limiting enabled
- CORS strictly configured
- HTTPS enforced
- Database connection pooling optimized
- Logging to centralized service

### Scalability Architecture
- Stateless backend (horizontally scalable)
- Database read replicas for reporting
- Caching layer (Redis) for frequent queries
- Background job queue for heavy operations
- API rate limiting per user
- Circuit breaker for external services

## Performance Optimization

### Database
- Connection pooling (pg-pool)
- Query optimization with indexes
- Prepared statements for parameterized queries
- Pagination for large result sets

### API
- Request/response compression
- Caching headers
- Async/await for non-blocking I/O
- Error handling doesn't expose internals

### Frontend
- Code splitting by routes
- Lazy loading components
- Image optimization
- Minification in production

### AI/ML
- Tool response caching
- Conversation history pagination
- Efficient prompt engineering
- API rate limiting compliance

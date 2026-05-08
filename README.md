# Lanka Milk Foods Inventory Management Chatbot

A production-grade AI-powered inventory management system for Lanka Milk Foods using LangGraph, Gemini 1.5 Flash, and advanced RAG architecture.

## Project Overview

This is an enterprise-level intelligent chatbot system designed to manage inventory operations for a dairy company. It combines:

- **LangGraph Agent Framework**: For intelligent workflow orchestration
- **Google Gemini 1.5 Flash**: Advanced language model for natural language understanding
- **Tool Calling**: Direct database integration through tool-based architecture
- **RAG Pipeline**: Retrieval-Augmented Generation to prevent hallucination
- **Neon PostgreSQL**: Production-grade relational database
- **React Frontend**: Modern user interface with real-time updates
- **Node.js Backend**: Scalable REST API architecture

## Architecture

```
User Interface (React)
        ↓
REST API (Node.js/Express)
        ↓
LangGraph Agent (Intent Analysis)
        ↓
Tool Calling Layer (8 specialized tools)
        ↓
Backend Service Layer (Data Retrieval)
        ↓
Neon PostgreSQL Database
        ↓
Retrieved Context (RAG)
        ↓
Gemini 1.5 Flash (Response Generation)
        ↓
Natural Language Response
```

## Key Features

### Core Inventory Management
- ✅ Real-time inventory tracking across multiple warehouses
- ✅ Low stock alerts and reorder point management
- ✅ Expiry tracking and risk assessment
- ✅ Warehouse-specific inventory views
- ✅ Product search and filtering

### AI Capabilities
- ✅ Natural language queries about inventory
- ✅ Intelligent tool selection and chaining
- ✅ Multi-step reasoning for complex queries
- ✅ Context-aware responses based on retrieved data
- ✅ RAG-based answer generation (no hallucination)

### Business Intelligence
- ✅ Inventory analytics and insights
- ✅ Stock movement tracking
- ✅ Supplier information management
- ✅ Intelligent recommendations
- ✅ Trend analysis and forecasting

### Security & Operations
- ✅ JWT authentication and authorization
- ✅ Role-based access control (RBAC)
- ✅ Conversation history management
- ✅ Audit logging
- ✅ Input validation and error handling

## Tech Stack

### Frontend
- React 18+
- TypeScript
- Tailwind CSS
- Axios for HTTP requests
- React Router for navigation

### Backend
- Node.js + Express
- TypeScript
- LangGraph for agent orchestration
- @google-cloud/generative-ai for Gemini integration
- Pino for structured logging

### Database
- Neon PostgreSQL
- pg driver with connection pooling
- Full-text search support

### Deployment
- Docker & Docker Compose
- Environment-based configuration
- Health check endpoints

## Quick Start

### Prerequisites
- Node.js 18+
- PostgreSQL (Neon)
- Google Gemini API key
- npm or yarn

### Environment Setup

Create `.env` file in backend directory:

```env
# Server
NODE_ENV=development
PORT=3000

# Database
DATABASE_URL=postgresql://user:password@host:port/dbname

# Authentication
JWT_SECRET=your-secret-key-here

# Gemini API
GEMINI_API_KEY=your-gemini-api-key

# Logging
LOG_LEVEL=info
```

### Installation

```bash
# Backend setup
cd backend
npm install
npm run build
npm run dev

# Frontend setup (in another terminal)
cd frontend
npm install
npm start
```

### Database Setup

```bash
# From backend directory
npm run db:setup    # Initialize schema
npm run db:seed     # Load sample data
```

## API Endpoints

### Authentication
- `POST /api/auth/register` - Register new user
- `POST /api/auth/login` - Login user
- `GET /api/auth/profile` - Get current user
- `PUT /api/auth/profile` - Update profile

### Chat
- `POST /api/chat/message` - Send message and get AI response
- `GET /api/chat/conversations` - List user conversations
- `GET /api/chat/conversations/:id` - Get conversation details
- `PUT /api/chat/conversations/:id` - Update conversation
- `DELETE /api/chat/conversations/:id` - Delete conversation

### Inventory
- `GET /api/inventory/summary` - Inventory overview
- `GET /api/inventory/low-stock` - Low stock items
- `GET /api/inventory/expiring` - Expiring products
- `GET /api/inventory/warehouses` - Warehouse inventory
- `GET /api/inventory/products/:id` - Product details
- `GET /api/inventory/search?q=query` - Search products
- `GET /api/inventory/movements` - Stock movements
- `GET /api/inventory/suppliers` - Supplier info

## Tool Definitions

The agent has access to 8 specialized tools:

1. **get_low_stock_items** - Find products below reorder points
2. **get_inventory_by_product** - Check product availability
3. **get_expiring_products** - Identify expiry risks
4. **get_warehouse_inventory** - View warehouse status
5. **get_inventory_summary** - High-level statistics
6. **search_products** - Find products by name/SKU
7. **get_stock_movements** - Review inventory changes
8. **get_supplier_information** - Check supplier details

## Example Queries

```
"Which products are low in stock?"
"Show me inventory status in Colombo warehouse"
"Which products are expiring within 7 days?"
"Do we have enough milk powder for next week?"
"What items should be restocked soon?"
"Give me a summary of inventory risks"
"Show stock movements for the last 30 days"
"Tell me about our suppliers"
```

## Database Schema

### Core Tables
- `users` - User accounts and roles
- `products` - Product catalog
- `warehouses` - Warehouse locations
- `inventory` - Current stock levels
- `stock_movements` - Historical movements
- `expiry_tracking` - Batch expiry information
- `suppliers` - Supplier details
- `alerts` - System alerts

### Conversation Tables
- `conversations` - Chat sessions
- `messages` - Message history

## Security Features

- JWT token-based authentication
- Password hashing with bcryptjs
- SQL injection prevention via parameterized queries
- CORS policy configuration
- Role-based authorization
- Input validation with Zod
- Rate limiting ready
- Error handling without data leaks

## Deployment

### Docker Setup

```bash
docker-compose up -d
```

### Environment Variables

All configuration is via environment variables:
- `DATABASE_URL` - PostgreSQL connection string
- `GEMINI_API_KEY` - Google Gemini API key
- `JWT_SECRET` - Secret for JWT signing
- `PORT` - Server port (default: 3000)
- `LOG_LEVEL` - Logging verbosity

## LangGraph Workflow

```
┌─────────────────┐
│  User Message   │
└────────┬────────┘
         │
         ▼
┌──────────────────────────┐
│  Intent Analysis Node    │
│  (Gemini understands)    │
└────────┬─────────────────┘
         │
         ▼
┌──────────────────────────┐
│  Tool Selection Node     │
│  (Choose best tools)     │
└────────┬─────────────────┘
         │
         ▼
┌──────────────────────────┐
│  Tool Execution Node     │
│  (Call database tools)   │
└────────┬─────────────────┘
         │
         ▼
┌──────────────────────────┐
│  Context Filtering Node  │
│  (Format retrieved data) │
└────────┬─────────────────┘
         │
         ▼
┌──────────────────────────┐
│  Prompt Construction     │
│  (Inject RAG context)    │
└────────┬─────────────────┘
         │
         ▼
┌──────────────────────────┐
│  Gemini Response Node    │
│  (Generate answer)       │
└────────┬─────────────────┘
         │
         ▼
┌──────────────────────────┐
│  Response Formatter      │
│  (Final output)          │
└────────┬─────────────────┘
         │
         ▼
┌─────────────────┐
│  User Response  │
└─────────────────┘
```

## RAG Architecture Details

The system prevents hallucination through:

1. **Strict Data Retrieval** - Only call database tools
2. **Context Injection** - Include all retrieved data in prompt
3. **Validation Layer** - Verify data before use
4. **Response Grounding** - Base answers only on retrieved data
5. **Error Handling** - Clear when data unavailable

## Development Guide

### Folder Structure

```
backend/
├── src/
│   ├── ai/
│   │   ├── agent.ts          # LangGraph agent
│   │   └── tools.ts          # Tool definitions
│   ├── config/
│   │   └── database.ts       # DB configuration
│   ├── middleware/
│   │   ├── auth.ts           # Authentication
│   │   └── errorHandler.ts   # Error handling
│   ├── routes/
│   │   ├── authRoutes.ts     # Auth endpoints
│   │   ├── chatRoutes.ts     # Chat endpoints
│   │   └── inventoryRoutes.ts # Inventory endpoints
│   ├── services/
│   │   ├── inventoryService.ts    # DB queries
│   │   └── conversationService.ts # Chat history
│   ├── utils/
│   │   ├── errors.ts         # Custom errors
│   │   ├── logger.ts         # Logging
│   │   └── validation.ts     # Input validation
│   └── index.ts              # Server entry point
├── database/
│   ├── schema.ts             # Database schema
│   └── seed.ts               # Sample data
├── package.json
├── tsconfig.json
└── .env

frontend/
├── src/
│   ├── components/
│   │   ├── ChatInterface.tsx     # Chat component
│   │   ├── InventoryDashboard.tsx
│   │   └── ...
│   ├── pages/
│   │   ├── LoginPage.tsx
│   │   ├── ChatPage.tsx
│   │   └── DashboardPage.tsx
│   ├── services/
│   │   ├── api.ts            # API client
│   │   └── authService.ts
│   ├── context/
│   │   └── AuthContext.tsx
│   ├── App.tsx
│   └── index.tsx
├── package.json
└── tsconfig.json
```

## Testing Strategy

### Backend Testing
- Unit tests for services
- Integration tests for API endpoints
- Tool execution tests
- Database query tests

### Frontend Testing
- Component tests with React Testing Library
- Integration tests for workflows
- E2E tests with Cypress

## Performance Optimization

- Database connection pooling
- Query optimization with indexes
- Response caching strategies
- Frontend code splitting
- API rate limiting
- Asset optimization

## Monitoring & Logging

- Structured logging with Pino
- Error tracking
- Performance metrics
- API request logging
- Database query logging

## Support & Documentation

For detailed implementation guides, see:
- `docs/ARCHITECTURE.md` - System design
- `docs/API.md` - API reference
- `docs/DEVELOPMENT.md` - Dev guide
- `docs/DEPLOYMENT.md` - Deployment guide

## License

MIT License - Lanka Milk Foods AI Team

## Contact

For questions or support, contact: ai-team@lankamail.com

---

**Built with ❤️ for Lanka Milk Foods**

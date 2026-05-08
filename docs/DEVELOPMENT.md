# Development Guide - Lanka Milk Foods Chatbot

## Project Structure

```
LankaMilkFood_chatbot/
├── backend/
│   ├── src/
│   │   ├── ai/
│   │   │   ├── agent.ts          # LangGraph orchestration
│   │   │   └── tools.ts          # Tool definitions
│   │   ├── config/
│   │   │   └── database.ts       # Database config
│   │   ├── middleware/
│   │   │   ├── auth.ts           # Auth middleware
│   │   │   └── errorHandler.ts   # Error handling
│   │   ├── routes/
│   │   │   ├── authRoutes.ts
│   │   │   ├── chatRoutes.ts
│   │   │   └── inventoryRoutes.ts
│   │   ├── services/
│   │   │   ├── inventoryService.ts
│   │   │   └── conversationService.ts
│   │   ├── utils/
│   │   │   ├── errors.ts
│   │   │   ├── logger.ts
│   │   │   └── validation.ts
│   │   └── index.ts              # Server entry point
│   ├── database/
│   │   ├── schema.ts
│   │   └── seed.ts
│   ├── package.json
│   ├── tsconfig.json
│   └── Dockerfile
│
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── ChatInterface.tsx
│   │   │   └── InventoryDashboard.tsx
│   │   ├── pages/
│   │   │   └── LoginPage.tsx
│   │   ├── services/
│   │   │   └── api.ts
│   │   ├── context/
│   │   │   └── AuthContext.tsx
│   │   ├── hooks/
│   │   │   └── useChat.ts
│   │   ├── App.tsx
│   │   └── index.tsx
│   ├── package.json
│   ├── tsconfig.json
│   ├── vite.config.ts
│   └── Dockerfile
│
├── database/
│   ├── schema.ts
│   └── seed.ts
│
├── docs/
│   ├── ARCHITECTURE.md
│   ├── API.md
│   ├── DEPLOYMENT.md
│   └── DEVELOPMENT.md
│
├── docker-compose.yml
├── .gitignore
└── README.md
```

---

## Setting Up Development Environment

### Step 1: Install Dependencies

```bash
# Backend
cd backend
npm install

# Frontend
cd ../frontend
npm install
```

### Step 2: Configure Environment Variables

**Backend (.env)**
```env
NODE_ENV=development
PORT=3000
DATABASE_URL=postgresql://localhost:5432/lankamilk
JWT_SECRET=dev-secret-key
GEMINI_API_KEY=your-api-key
LOG_LEVEL=debug
```

**Frontend (.env)**
```env
REACT_APP_API_URL=http://localhost:3000/api
```

### Step 3: Database Setup

```bash
# Start PostgreSQL
brew services start postgresql  # macOS

# Create database
createdb lankamilk

# Run migrations
npm run db:setup
npm run db:seed
```

### Step 4: Start Development Servers

**Terminal 1 - Backend**
```bash
cd backend
npm run dev
```

**Terminal 2 - Frontend**
```bash
cd frontend
npm run dev
```

Access at:
- Frontend: http://localhost:5173
- Backend: http://localhost:3000

---

## Development Workflow

### Adding a New API Endpoint

1. **Define Route Handler** (`src/routes/`)
```typescript
router.get('/endpoint', authenticateToken, asyncHandler(async (req, res) => {
  // Implementation
}));
```

2. **Create Service** (`src/services/`)
```typescript
export async function serviceFunction(): Promise<any> {
  // Business logic
}
```

3. **Update Frontend** (`frontend/src/services/api.ts`)
```typescript
async function newEndpoint(): Promise<any> {
  return this.client.get('/endpoint');
}
```

4. **Use in Component**
```typescript
const data = await apiClient.newEndpoint();
```

### Adding a New Tool

1. **Define Tool** (`src/ai/tools.ts`)
```typescript
export async function new_tool(input: ToolInput): Promise<ToolResult> {
  // Tool implementation
}

// Add to TOOL_REGISTRY
export const TOOL_REGISTRY = {
  new_tool,
  // ...
};

// Add schema
export const TOOL_SCHEMAS = [
  {
    name: 'new_tool',
    description: '...',
    inputSchema: { ... },
  },
  // ...
];
```

2. **Test Tool Execution**
```typescript
const result = await new_tool({ param: value });
console.log(result);
```

3. **Agent Will Auto-use** when appropriate

### Adding a New React Component

1. **Create Component** (`src/components/`)
```typescript
export function MyComponent() {
  return (
    <div className="...">
      {/* JSX */}
    </div>
  );
}
```

2. **Export and Use**
```typescript
import { MyComponent } from '../components/MyComponent';

<MyComponent />
```

### Database Schema Changes

1. **Plan Changes** - Document what's being added/modified
2. **Write Migration** - Create SQL in `database/schema.ts`
3. **Test Locally** - Run on dev database
4. **Update Services** - Update query functions
5. **Test Queries** - Verify with sample data
6. **Document** - Update API documentation

---

## Code Style & Standards

### TypeScript

- Strict mode enabled
- No `any` types without justification
- Interfaces for all data structures
- Proper error handling

```typescript
// Good
interface User {
  id: string;
  email: string;
}

async function getUser(id: string): Promise<User> {
  try {
    return await db.getUser(id);
  } catch (error) {
    throw new NotFoundError('User not found');
  }
}

// Bad
async function getUser(id: any): Promise<any> {
  return db.getUser(id);
}
```

### React

- Functional components with hooks
- Custom hooks for logic
- Props interfaces
- Proper dependency arrays

```typescript
// Good
interface MyComponentProps {
  title: string;
  onClose: () => void;
}

function MyComponent({ title, onClose }: MyComponentProps) {
  const [state, setState] = useState('');
  
  useEffect(() => {
    // Effect logic
  }, []);
  
  return <div>{title}</div>;
}

// Bad
function MyComponent(props: any) {
  let state = '';
  return <div>{props.title}</div>;
}
```

### Naming Conventions

- **Files**: `camelCase.ts`, `PascalCase.tsx`
- **Functions**: `camelCase()`
- **Classes**: `PascalCase`
- **Constants**: `UPPER_SNAKE_CASE`
- **Database**: `snake_case`

### Comments & Documentation

```typescript
/**
 * Fetch user by ID from database
 * 
 * @param id - User ID
 * @returns User object
 * @throws NotFoundError if user doesn't exist
 * @example
 * const user = await getUser('123');
 */
async function getUser(id: string): Promise<User> {
  // ...
}
```

---

## Testing Strategy

### Backend Testing

```bash
# Run tests
npm test

# With coverage
npm test -- --coverage

# Watch mode
npm test -- --watch
```

### Frontend Testing

```bash
# Component tests
npm test -- ChatInterface.test.tsx

# E2E tests
npm run e2e
```

### Manual Testing Checklist

- [ ] Authentication flow works
- [ ] Chat sends and receives messages
- [ ] Tools execute correctly
- [ ] Database queries return accurate data
- [ ] Error handling works
- [ ] UI is responsive
- [ ] Performance is acceptable

---

## Debugging Tips

### Backend Debugging

```bash
# Run with debug logging
DEBUG=* npm run dev

# Use VS Code debugger
# Add breakpoint → F5 → Debug

# Check database directly
psql lankamilk
SELECT * FROM inventory LIMIT 10;
```

### Frontend Debugging

```bash
# React DevTools
# Install Chrome extension

# Console logging
console.log('Value:', value);

# Network tab
# Check API requests in Network tab

# React Profiler
# Use React Profiler for performance
```

### Common Issues

**Database Connection Error**
```bash
# Check connection string
echo $DATABASE_URL

# Test connection
psql $DATABASE_URL -c "SELECT 1"

# Restart database
brew services restart postgresql
```

**Module Not Found**
```bash
# Clear cache and reinstall
rm -rf node_modules package-lock.json
npm install
```

**API Not Responding**
```bash
# Check if server is running
curl http://localhost:3000/health

# Check logs
npm run dev  # Watch output
```

---

## Performance Optimization

### Backend Optimization

```typescript
// Use connection pooling
const pool = new Pool({
  max: 20,
  idleTimeoutMillis: 30000,
});

// Use prepared statements
const query = 'SELECT * FROM users WHERE id = $1';
const result = await pool.query(query, [userId]);

// Add indexes
CREATE INDEX idx_inventory_product_id ON inventory(product_id);

// Pagination for large results
LIMIT 50 OFFSET 0
```

### Frontend Optimization

```typescript
// Code splitting
const ChatPage = lazy(() => import('./pages/ChatPage'));

// Memoization
const MemoizedComponent = memo(MyComponent);

// Lazy loading
{isVisible && <HeavyComponent />}

// Image optimization
<img src="image.webp" alt="description" />
```

### Database Optimization

```sql
-- Analyze query performance
EXPLAIN ANALYZE SELECT * FROM inventory JOIN products ON ...;

-- Create indexes
CREATE INDEX idx_expiry_date ON expiry_tracking(expiry_date);

-- Vacuum
VACUUM ANALYZE;
```

---

## Git Workflow

### Branch Naming
- `feature/description` - New feature
- `bugfix/description` - Bug fix
- `docs/description` - Documentation
- `refactor/description` - Code refactoring

### Commit Messages
```
feat(auth): add JWT token validation
fix(chat): handle null messages correctly
docs(api): update endpoint documentation
refactor(db): optimize inventory queries
```

### Pull Request Process
1. Create feature branch
2. Make changes
3. Write/update tests
4. Create pull request
5. Code review
6. Merge to main

```bash
# Create feature branch
git checkout -b feature/my-feature

# Make changes and commit
git add .
git commit -m "feat(chat): add message persistence"

# Push and create PR
git push origin feature/my-feature
```

---

## Useful Commands

### Backend

```bash
npm run dev              # Start dev server
npm run build            # Build TypeScript
npm start                # Run production
npm test                 # Run tests
npm run db:setup         # Initialize database
npm run db:seed          # Load sample data
```

### Frontend

```bash
npm run dev              # Start dev server
npm run build            # Build for production
npm run preview          # Preview build
npm run type-check       # Check TypeScript
```

### Docker

```bash
docker-compose up -d     # Start all services
docker-compose down      # Stop services
docker-compose logs -f   # View logs
docker-compose exec backend npm run db:setup  # Run migrations
```

### Database

```bash
psql lankamilk                              # Connect to DB
SELECT COUNT(*) FROM products;              # Count products
SELECT * FROM inventory WHERE qty < 50;    # Find low stock
\dt                                         # List tables
\d products                                 # Describe table
```

---

## Learning Resources

- [TypeScript Handbook](https://www.typescriptlang.org/docs/)
- [React Documentation](https://react.dev)
- [Express.js Guide](https://expressjs.com)
- [PostgreSQL Documentation](https://www.postgresql.org/docs/)
- [LangGraph Documentation](https://langchain-ai.github.io/langgraph/)
- [Google Gemini API](https://ai.google.dev)

---

## Troubleshooting

### Issue: Port already in use
```bash
# Find process using port
lsof -i :3000
# Kill process
kill -9 <PID>
```

### Issue: Database locked
```bash
# Check active connections
SELECT * FROM pg_stat_activity;
# Terminate connection
SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = 'lankamilk';
```

### Issue: Out of memory
```bash
# Increase Node.js heap
NODE_OPTIONS="--max-old-space-size=4096" npm start
```

### Issue: Slow API response
```bash
# Add logging to identify bottleneck
logger.time('db-query');
const result = await db.query(...);
logger.timeEnd('db-query');

# Check database performance
EXPLAIN ANALYZE SELECT ...;
```

---

## Contributing

1. Fork repository
2. Create feature branch
3. Make changes with tests
4. Ensure code passes linting
5. Update documentation
6. Submit pull request

See `CONTRIBUTING.md` for detailed guidelines.

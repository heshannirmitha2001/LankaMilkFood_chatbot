# Deployment Guide - Lanka Milk Foods Chatbot

## Pre-Deployment Checklist

- [ ] All environment variables configured
- [ ] Database backups created
- [ ] Frontend build tested
- [ ] Backend tests passing
- [ ] Security review completed
- [ ] Performance tested
- [ ] Monitoring configured
- [ ] Rollback plan documented

---

## Local Development

### Prerequisites
- Node.js 18+
- PostgreSQL 12+
- Git

### Setup

```bash
# Clone repository
git clone <repository-url>
cd LankaMilkFood_chatbot

# Backend setup
cd backend
cp .env.example .env
# Edit .env with your values
npm install
npm run db:setup
npm run db:seed
npm run dev

# Frontend setup (in another terminal)
cd frontend
cp .env.example .env
npm install
npm run dev
```

Access:
- Frontend: http://localhost:5173
- Backend: http://localhost:3000
- API Docs: http://localhost:3000/api

---

## Docker Deployment

### Using Docker Compose (Recommended for Development)

```bash
# Set environment variables
export GEMINI_API_KEY=your-api-key

# Start all services
docker-compose up -d

# View logs
docker-compose logs -f

# Stop services
docker-compose down
```

### Using Docker (Production)

```bash
# Build images
docker build -t lankamilk-backend:1.0 ./backend
docker build -t lankamilk-frontend:1.0 ./frontend

# Run backend
docker run -d \
  --name lankamilk-backend \
  -p 3000:3000 \
  -e DATABASE_URL=postgresql://... \
  -e GEMINI_API_KEY=... \
  lankamilk-backend:1.0

# Run frontend
docker run -d \
  --name lankamilk-frontend \
  -p 5173:5173 \
  -e REACT_APP_API_URL=http://your-backend-url/api \
  lankamilk-frontend:1.0
```

---

## Cloud Deployment

### Neon PostgreSQL Setup

1. Go to https://neon.tech
2. Create account and project
3. Copy connection string
4. Add to backend `.env`:
```
DATABASE_URL=postgresql://user:password@endpoint.neon.tech/dbname
```
5. Initialize schema:
```bash
npm run db:setup
npm run db:seed
```

### Deploying to Vercel (Frontend)

```bash
# Install Vercel CLI
npm i -g vercel

# Deploy frontend
cd frontend
vercel

# Configure environment variables in Vercel dashboard
REACT_APP_API_URL=https://your-backend-url/api
```

### Deploying to Railway (Backend)

1. Sign up at https://railway.app
2. Connect GitHub repository
3. Create PostgreSQL service from template
4. Create Node.js service
5. Configure environment variables:
   - DATABASE_URL
   - GEMINI_API_KEY
   - JWT_SECRET
6. Deploy

### Deploying to Heroku (Backend)

```bash
# Install Heroku CLI
brew tap heroku/brew && brew install heroku

# Login
heroku login

# Create app
heroku create lankamilk-backend

# Add PostgreSQL
heroku addons:create heroku-postgresql:hobby-dev

# Set environment variables
heroku config:set GEMINI_API_KEY=your-key
heroku config:set JWT_SECRET=your-secret

# Deploy
git push heroku main

# Run migrations
heroku run npm run db:setup

# View logs
heroku logs --tail
```

---

## AWS Deployment

### Using AWS EC2

```bash
# SSH into instance
ssh -i key.pem ec2-user@your-instance-ip

# Update system
sudo yum update -y

# Install Node.js
curl -sL https://rpm.nodesource.com/setup_18.x | sudo bash -
sudo yum install -y nodejs

# Install PostgreSQL client
sudo yum install -y postgresql15-client

# Clone and setup
git clone <repo>
cd LankaMilkFood_chatbot/backend
npm install

# Setup .env
nano .env

# Start with PM2
npm i -g pm2
pm2 start npm --name "lankamilk-backend" -- start
pm2 startup
pm2 save
```

### Using AWS RDS for Database

1. Create RDS PostgreSQL instance
2. Configure security groups
3. Update DATABASE_URL in application
4. Run migrations

### Using AWS Lambda (Serverless)

For serverless deployment, additional configuration needed:
- Serverless Framework setup
- RDS proxy for connections
- API Gateway configuration
- Environment variables in Lambda

---

## DigitalOcean App Platform

1. Connect GitHub repository
2. Create PostgreSQL database
3. Configure build commands:
```
npm install
npm run build
```
4. Configure run command:
```
npm start
```
5. Set environment variables
6. Deploy

---

## Production Considerations

### Security

```bash
# Generate strong JWT secret
openssl rand -base64 32

# Use environment variables
export JWT_SECRET=generated-secret
export GEMINI_API_KEY=api-key
export DATABASE_URL=production-db-url
```

### Database

```sql
-- Create production user
CREATE USER produser WITH PASSWORD 'strong-password';
GRANT CONNECT ON DATABASE lankamilk_production TO produser;
GRANT USAGE ON SCHEMA public TO produser;
GRANT CREATE ON SCHEMA public TO produser;

-- Create backups
pg_dump -U produser -h host -d dbname > backup.sql

-- Restore from backup
psql -U produser -h host -d dbname < backup.sql
```

### Monitoring

Set up monitoring for:
- Application errors
- Database performance
- API latency
- Resource usage
- Uptime

### Logging

```javascript
// Configure centralized logging (e.g., Loggly, DataDog)
const logger = require('pino')({
  transport: {
    target: 'pino-loggly',
    options: {
      token: process.env.LOGGLY_TOKEN
    }
  }
});
```

### Rate Limiting

```typescript
import rateLimit from 'express-rate-limit';

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100 // limit each IP to 100 requests per windowMs
});

app.use('/api/', limiter);
```

### HTTPS

Always use HTTPS in production:
```bash
# Using Let's Encrypt with Certbot
sudo certbot certonly --standalone -d yourdomain.com
```

---

## Monitoring & Maintenance

### Health Checks

```bash
# Check application
curl http://your-server/health

# Check database
curl http://your-server/health/db
```

### Viewing Logs

```bash
# PM2
pm2 logs lankamilk-backend

# Docker
docker logs lankamilk-backend

# Systemd
journalctl -u lankamilk-backend -f
```

### Database Maintenance

```sql
-- Vacuum and analyze
VACUUM ANALYZE;

-- Check table sizes
SELECT schemaname, tablename, pg_size_pretty(pg_total_relation_size(schemaname||'.'||tablename)) 
FROM pg_tables 
WHERE schemaname != 'pg_catalog' 
ORDER BY pg_total_relation_size(schemaname||'.'||tablename) DESC;

-- Check index usage
SELECT * FROM pg_stat_user_indexes 
WHERE idx_scan = 0 
ORDER BY relpages DESC;
```

### Performance Optimization

```bash
# Monitor resource usage
top -b -n 1

# Check open connections
ps aux | grep node

# Monitor network
netstat -tuln
```

---

## Backup & Recovery

### Automated Backups

```bash
#!/bin/bash
# backup.sh
TIMESTAMP=$(date +%Y%m%d_%H%M%S)
pg_dump $DATABASE_URL > backup_$TIMESTAMP.sql
# Upload to cloud storage
```

Schedule with cron:
```bash
0 2 * * * /path/to/backup.sh
```

### Recovery Procedure

```bash
# Restore from backup
psql $DATABASE_URL < backup_20240115_020000.sql

# Verify data
psql $DATABASE_URL -c "SELECT COUNT(*) FROM products;"
```

---

## Rollback Procedure

1. **Identify Issue**: Check logs and monitoring
2. **Stop Current**: Stop application
3. **Restore Database**: (if schema changed)
4. **Revert Code**: `git revert <commit>`
5. **Restart**: Start previous version
6. **Verify**: Run health checks

---

## Scaling Strategy

### Horizontal Scaling (Multiple Servers)

```
Load Balancer (Nginx)
    ├─ Server 1 (Backend)
    ├─ Server 2 (Backend)
    └─ Server 3 (Backend)
        ↓
    PostgreSQL (Read Replicas)
```

### Vertical Scaling (Larger Servers)

- Increase CPU cores
- Increase RAM
- Increase storage
- Upgrade database instance

### Database Scaling

```sql
-- Create read replica
CREATE PUBLICATION prod_pub FOR ALL TABLES;

-- On replica server
CREATE SUBSCRIPTION prod_sub CONNECTION 'postgresql://...' PUBLICATION prod_pub;
```

---

## Disaster Recovery

1. **RTO** (Recovery Time Objective): < 1 hour
2. **RPO** (Recovery Point Objective): < 15 minutes

```bash
# Test recovery
1. Backup daily
2. Test restore weekly
3. Document recovery steps
4. Train team
```

---

## Cost Optimization

- Use managed databases (Neon, AWS RDS)
- Auto-scaling groups
- Spot instances for non-critical tasks
- CDN for static assets
- Monitor and alert on costs

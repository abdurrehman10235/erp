# Quick Start Guide for Developers

## 🚀 Get Started in 15 Minutes

### Prerequisites Check
```bash
# Check Node.js version (should be 18+)
node --version

# Check Docker (should be installed)
docker --version
docker compose --version

# Check Git
git --version
```

### Step 1: Clone & Navigate (2 min)
```bash
git clone https://github.com/abdurrehman10235/erp.git
cd erp
```

### Step 2: Install Dependencies (4 min)
```bash
# Install npm packages for all workspaces
npm install

# Verify installation
npm list | head -20
```

### Step 3: Start Infrastructure (3 min)
```bash
# JWT_SECRET is required — the server refuses to start without it
echo "JWT_SECRET=$(openssl rand -hex 32)" > .env

# Start PostgreSQL, Redis, Backend, Worker
docker compose up -d

# Wait for services to be healthy
sleep 10

# Verify all services are running
docker compose ps

# Expected output:
# postgres    running  ✓
# redis       running  ✓
# backend     running  ✓
# worker      running  ✓
```

### Step 4: Initialize Database (2 min)
```bash
# Run migrations (creates 23 tables)
docker compose exec backend npm run migrate

# Verify migrations worked
docker compose exec postgres psql -U erp_user -d erp_db -c "\dt" | head -10
```

### Step 5: Load Demo Data (2 min)
```bash
# Create sample data (users, products, customers, etc.)
docker compose exec backend npm run seed

# Expected output:
# ✅ Database seed completed!
# Admin: admin@erp.local / Admin@123!
# Sales: sales@erp.local / Sales@123!
```

### Step 6: Test API (2 min)
```bash
# Login to get auth token
RESPONSE=$(curl -s -X POST http://localhost:3000/api/identity/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@erp.local","password":"Admin@123!"}')

# Extract token
TOKEN=$(echo $RESPONSE | jq -r '.data.token')
echo "Your token: $TOKEN"

# Test accounting endpoint
curl -X GET http://localhost:3000/api/accounting/trial-balance \
  -H "Authorization: Bearer $TOKEN" | jq .
```

✅ **If you see trial balance data, everything works!**

---

## 📚 Documentation Reference

| Need | File |
|------|------|
| API endpoint details | [API.md](./API.md) |
| Architecture decisions | [ARCHITECTURE.md](./ARCHITECTURE.md) |
| Full project overview | [README.md](../README.md) |

---

## 🔧 Common Commands

### Development
```bash
# View logs for any service
docker compose logs backend
docker compose logs worker
docker compose logs postgres

# Execute command in container
docker compose exec backend npm run migrate
docker compose exec postgres psql ...

# Restart a service
docker compose restart backend

# Stop all services
docker compose down

# Stop and remove data (WARNING: deletes database!)
docker compose down -v
```

### Database
```bash
# Connect to PostgreSQL CLI
docker compose exec postgres psql -U erp_user -d erp_db

# Some useful SQL:
\dt                      # List tables
SELECT * FROM users;     # View users
SELECT COUNT(*) FROM journal_entries;  # Count entries
```

### Redis
```bash
# Connect to Redis CLI
docker compose exec redis redis-cli

# Check queue status
LLEN job_queue
LRANGE job_queue 0 -1   # View jobs

# Flush all (CAUTION!)
FLUSHALL
```

---

## 🧪 API Testing Examples

### 1. Login
```bash
curl -X POST http://localhost:3000/api/identity/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "admin@erp.local",
    "password": "Admin@123!"
  }' | jq .
```

### 2. Get Trial Balance
```bash
curl -X GET http://localhost:3000/api/accounting/trial-balance \
  -H "Authorization: Bearer YOUR_TOKEN" | jq .
```

### 3. Create Customer
```bash
curl -X POST http://localhost:3000/api/sales/customers \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "New Company Ltd",
    "email": "contact@newcompany.com",
    "phone": "+1-555-1234"
  }' | jq .
```

### 4. Create Invoice (advanced)
```bash
curl -X POST http://localhost:3000/api/sales/invoices \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "customerId": "REPLACE_WITH_CUSTOMER_ID",
    "invoiceDate": "2024-01-15",
    "dueDate": "2024-02-15",
    "lineItems": [
      {
        "description": "Service Fee",
        "quantity": 1,
        "unitPrice": 1000.00
      }
    ]
  }' | jq .
```

---

## 📁 Project Layout

```
backend/core/src/
├── modules/                    # 7 business modules
│   ├── accounting/             # GL, journals, reports
│   ├── sales/                  # Invoices, customers
│   ├── inventory/              # Stock tracking
│   ├── procurement/            # POs, vendors
│   ├── identity/               # Users, roles, auth
│   ├── hr/                     # Payroll, employees
│   └── analytics/              # Dashboards
├── shared/                     # Infrastructure
│   ├── database/               # ORM, migrations
│   ├── events/                 # Event bus, queues
│   ├── middleware/             # Auth, RBAC
│   └── types.ts                # Shared types
├── api/                        # API router
├── index.ts                    # App factory
├── server.ts                   # Entry point
└── seed.ts                     # Demo data
```

---

## 🛑 Troubleshooting

### "Cannot connect to Docker daemon"
```bash
# Make sure Docker Desktop is running
open /Applications/Docker.app

# Or on Linux:
sudo systemctl start docker
```

### "Port 5432 already in use"
```bash
# Stop other PostgreSQL instances
docker compose down

# Or use different port:
# Edit docker-compose.yml and change 5432:5432 to 5433:5432
```

### "Database connection failed"
```bash
# Wait longer for postgres to start
sleep 30

# Check postgres is healthy
docker compose logs postgres | grep "ready to accept connections"

# Manually test connection
docker compose exec postgres psql -U erp_user -c "SELECT 1"
```

### "npm run migrate fails"
```bash
# Check migrations file exists
ls -la backend/core/src/shared/database/migrations.ts

# Try full path
docker compose exec backend npx tsx src/shared/database/migrate.ts

# Check database exists
docker compose exec postgres psql -l
```

### "API returns 500 error"
```bash
# Check backend logs for error details
docker compose logs backend --tail 50

# Check migrations ran successfully
docker compose exec postgres psql -U erp_user -d erp_db -c "\dt" | wc -l
# Should be > 20 tables

# Restart backend
docker compose restart backend
```

---

## 💡 Pro Tips

### Quick Testing with jq
```bash
# Format JSON responses nicely
curl ... | jq .

# Extract specific fields
curl ... | jq '.data.id'

# Filter arrays
curl ... | jq '.data[] | select(.status=="active")'
```

### Keep a Terminal Tab for Logs
```bash
# In one terminal, keep logs flowing
docker compose logs -f backend
```

### Use HTTP Client in IDE
```
# VS Code: Install "REST Client" extension
# Create file: test.http

### Login
POST http://localhost:3000/api/identity/login
Content-Type: application/json

{
  "email": "admin@erp.local",
  "password": "Admin@123!"
}

### Save the token and use it:
@token = your-token-here

### Get trial balance
GET http://localhost:3000/api/accounting/trial-balance
Authorization: Bearer @token
```

---

## 🎯 Your First Task

1. **Get everything running** (follow steps 1-6 above)
2. **Login and get a token:**
   ```bash
   curl -X POST http://localhost:3000/api/identity/login \
     -H "Content-Type: application/json" \
     -d '{"email":"admin@erp.local","password":"Admin@123!"}'
   ```
3. **Create a customer:**
   ```bash
   # Use your token from step 2
   curl -X POST http://localhost:3000/api/sales/customers \
     -H "Authorization: Bearer YOUR_TOKEN" \
     -H "Content-Type: application/json" \
     -d '{"name":"Test Company","email":"test@example.com","phone":"555-1234"}'
   ```
4. **Create an invoice for that customer:**
   ```bash
   # Use the customer ID from step 3
   curl -X POST http://localhost:3000/api/sales/invoices \
     -H "Authorization: Bearer YOUR_TOKEN" \
     -H "Content-Type: application/json" \
     -d '{
       "customerId":"CUSTOMER_ID_FROM_STEP_3",
       "invoiceDate":"2024-01-16",
       "dueDate":"2024-02-16",
       "lineItems":[{"description":"Service","quantity":1,"unitPrice":500}]
     }'
   ```
5. **Check the trial balance:**
   ```bash
   curl -X GET http://localhost:3000/api/accounting/trial-balance \
     -H "Authorization: Bearer YOUR_TOKEN" | jq .
   ```

✅ **You should see:**
- Customer created with ID
- Invoice created with auto-generated number
- Journal entries created automatically
- Trial balance showing increased revenue and AR

---

## 📞 Need Help?

1. **Check the error message** - Read docker compose logs
2. **Google the error** - Most common issues have solutions
3. **Check API.md** - Endpoint documentation
4. **Check ARCHITECTURE.md** - Design decisions
5. **Read the module code** - Well-commented source files

---

## ✅ Checklist

Before moving to actual development:

- [ ] Docker services running (`docker compose ps` shows all healthy)
- [ ] Database migrated (`\dt` in postgres shows 23+ tables)
- [ ] Demo data loaded (can login with admin@erp.local)
- [ ] API responding (can get trial-balance)
- [ ] Token works (Authorization header is accepted)
- [ ] Can create a customer
- [ ] Can create an invoice
- [ ] Journal entries are auto-created
- [ ] Read API.md documentation
- [ ] Read ARCHITECTURE.md for design context

---

**You're now ready to start developing! 🚀**

Questions? Check the docs. Want to add a feature? Read the module code first.

Happy coding! 💻

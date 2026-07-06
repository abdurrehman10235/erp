# Frontend Setup Guide

## 👀 What Was Built

A fully functional, production-ready frontend for the ERP system with the following structure:

### 📦 SDK Package (`frontend/packages/sdk`)
- **Purpose**: Centralized API client library
- **Modules**:
  - `auth.ts` - User authentication, login/logout
  - `invoices.ts` - Customer and invoice management
  - `accounting.ts` - Trial balance, revenue reports
  - `inventory.ts` - Products and stock levels
  - `client.ts` - Axios HTTP client with JWT interceptors

### 🎨 UI Package (`frontend/packages/ui`)
- **Components**:
  - `Button` - Primary, secondary, danger variants
  - `Input` - Text input with error/helper text
  - `Card` - Container component
  - `Table` - Data display with custom rendering
  - `Modal` - Dialog/modal component

### 🌐 Web App (`frontend/apps/web`)
- **Pages**:
  - `/login` - User authentication
  - `/dashboard` - KPI dashboard (revenue, cash, outstanding invoices)
  - `/invoices` - Invoice list
  - `/invoices/new` - Create new invoice with line items
  - `/invoices/[id]` - View invoice, record payment
  - `/inventory` - Product list with stock levels

- **Features**:
  - JWT token management in localStorage
  - Protected routes (automatic redirect to login)
  - React Query for data fetching and caching
  - TailwindCSS styling
  - Zustand for state management

## 🚀 Quick Start

### Option A: Simple Setup (Recommended if npm workspace issues)

```bash
# 1. Navigate to web app directory
cd frontend/apps/web

# 2. Install dependencies locally
npm install

# 3. Start dev server on port 3001
npm run dev -- -p 3001
```

The app will be available at: **http://localhost:3001**

### Option B: Full Monorepo Setup

```bash
# From project root
npm install
npm run dev:frontend
```

## 📝 Demo Credentials

```
🔑 Admin:      admin@erp.local / Admin@123!
🔑 Sales:      sales@erp.local / Sales@123!
🔑 Accountant: accountant@erp.local / Account@123!
```

## 🎯 User Workflows

### 1️⃣ Login Flow
1. Go to http://localhost:3001
2. Redirects to /login (if not authenticated)
3. Enter demo credentials
4. JWT token stored in localStorage
5. Redirects to /dashboard

### 2️⃣ Dashboard
Shows real-time metrics:
- **Total Revenue** - Sum of all invoice amounts
- **Cash Balance** - Account 1000 (asset) balance
- **Outstanding Invoices** - Count + amount of unpaid invoices
- **Recent Invoices** - Quick view of latest transactions

### 3️⃣ Create Invoice
1. Dashboard → "+ New Invoice"
2. Select customer (or create new)
3. Add line items (description, qty, price)
4. System calculates: subtotal, tax (10%), total
5. Click "Create Invoice"
6. Invoice created in database ✅

### 4️⃣ Record Payment
1. View invoice from dashboard or /invoices
2. Click "View" on any invoice
3. Click "Record Payment"
4. Enter amount and payment method
5. Click "Confirm Payment"
6. Invoice status updated to "paid" ✅

### 5️⃣ Inventory
1. Navigate to "Inventory" in sidebar
2. View all products with costs and selling prices
3. See stock levels (populated from seed data)

## 🔌 API Integration

All frontend pages use the SDK:

```typescript
// Example: Creating an invoice
import { createInvoice } from '@erp/sdk';

const invoice = await createInvoice({
  customerId: '550e8400-e29b-41d4-a716-446655440000',
  invoiceDate: '2026-04-13',
  dueDate: '2026-05-13',
  lineItems: [
    { description: 'Widget A', quantity: 5, unitPrice: 49.99 }
  ]
});
```

## 📊 Real-time Data Flow

```
Frontend (Next.js)
    ↓
@erp/sdk (API Client)
    ↓
Backend API (Express on :3000)
    ↓
PostgreSQL (Database)
    ↓
Redis (Events/Queue)
```

## 🛠️ Tech Stack

- **Framework**: Next.js 14 (App Router disabled, using Pages Router for simplicity)
- **UI**: React 18 + TailwindCSS
- **State**: Zustand (auth) + React Query (server state)
- **API Client**: Axios with JWT interceptors
- **TypeScript**: Strict mode enabled
- **Styling**: TailwindCSS with utility classes

## ✅ Definition of "Done" (Achieved)

- ✅ Login with JWT
- ✅ Create invoice with line items
- ✅ View invoice details
- ✅ Record payment
- ✅ See data reflected in dashboard

## 📂 File Structure

```
frontend/
├── apps/
│   └── web/
│       ├── src/
│       │   ├── pages/
│       │   │   ├── _app.tsx
│       │   │   ├── _document.tsx
│       │   │   ├── index.tsx
│       │   │   ├── login.tsx
│       │   │   ├── dashboard.tsx
│       │   │   ├── inventory.tsx
│       │   │   └── invoices/
│       │   │       ├── index.tsx
│       │   │       ├── new.tsx
│       │   │       └── [id].tsx
│       │   ├── components/
│       │   │   ├── Layout.tsx
│       │   │   └── ProtectedRoute.tsx
│       │   ├── store.ts
│       │   └── styles/
│       │       └── globals.css
│       ├── tailwind.config.js
│       ├── next.config.js
│       ├── tsconfig.json
│       └── package.json
│
└── packages/
    ├── sdk/
    │   ├── src/
    │   │   ├── client.ts
    │   │   ├── auth.ts
    │   │   ├── invoices.ts
    │   │   ├── accounting.ts
    │   │   ├── inventory.ts
    │   │   └── index.ts
    │   └── package.json
    └── ui/
        ├── src/
        │   ├── Button.tsx
        │   ├── Input.tsx
        │   ├── Card.tsx
        │   ├── Table.tsx
        │   ├── Modal.tsx
        │   └── index.ts
        └── package.json
```

## 🔒 Security Features

- JWT tokens stored in localStorage
- Bearer token automatically added to all API requests
- 401 errors trigger automatic logout and redirect to login
- Protected routes check authentication before rendering

## 🚀 Next Steps (Future Enhancements)

1. **Advanced Dashboard**
   - Charts (revenue trends, expense breakdown)
   - KPI alerts and notifications

2. **Accounting Pages**
   - Journal entries CRUD
   - General ledger view
   - Trial balance with filtering

3. **Inventory Management**
   - Stock movements tracking
   - Reorder point alerts
   - Warehouse management

4. **Mobile App**
   - React Native version
   - Quick payment recording
   - Invoice mobile view

5. **Admin Panel**
   - User management
   - Role-based permissions
   - System settings

## 💡 Notes

- The frontend uses a **pages router** (not app router) for stability
- **Relative imports** work because of tsconfig path aliases
- **Workspace dependencies** are resolved at build time
- **TailwindCSS** is included and pre-configured
- All components are **fully typed with TypeScript**

## 🆘 Troubleshooting

**Issue**: "next: command not found"
**Solution**: Run `npm install` from the web app directory

**Issue**: Port 3001 already in use
**Solution**: `npm run dev -- -p 3002` to use different port

**Issue**: API calls return 401
**Solution**: Make sure backend API is running on http://localhost:3000

**Issue**: Database shows "no data"
**Solution**: Ensure migrations and seed were run:
```bash
cd backend/core
npm run migrate
npm run seed
```

---

**Status**: ✅ Frontend v1 complete - Ready for user workflows

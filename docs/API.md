# API Documentation

## Overview

The ERP Platform provides a comprehensive REST API for all operations. All requests require authentication via JWT tokens.

## Authentication

### Getting a Token

```bash
POST /api/v1/auth/login
Content-Type: application/json

{
  "email": "user@example.com",
  "password": "password"
}

Response:
{
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "user": {
    "id": "uuid",
    "email": "user@example.com",
    "roles": ["admin"]
  }
}
```

### Using the Token

All subsequent requests must include the token in the Authorization header:

```bash
GET /api/v1/accounting/chart-of-accounts
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

## Response Format

All responses follow a consistent format:

### Success Response
```json
{
  "success": true,
  "data": {
    ...
  },
  "timestamp": "2024-01-15T10:30:00Z",
  "requestId": "req-uuid"
}
```

### Error Response
```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Invalid request data",
    "details": {
      "field": ["error message"]
    }
  },
  "timestamp": "2024-01-15T10:30:00Z",
  "requestId": "req-uuid"
}
```

## Pagination

For list endpoints, use pagination parameters:

```bash
GET /api/v1/invoices?page=1&limit=20&sortBy=createdAt&sortOrder=desc
```

Response:
```json
{
  "items": [...],
  "total": 150,
  "page": 1,
  "limit": 20,
  "totalPages": 8
}
```

## API Endpoints

### Accounting Service

#### Chart of Accounts
```
GET    /api/v1/accounting/chart-of-accounts       - List accounts
POST   /api/v1/accounting/chart-of-accounts       - Create account
GET    /api/v1/accounting/chart-of-accounts/:id   - Get account details
PUT    /api/v1/accounting/chart-of-accounts/:id   - Update account
```

#### Journal Entries
```
GET    /api/v1/accounting/journal-entries         - List entries
POST   /api/v1/accounting/journal-entries         - Create entry
GET    /api/v1/accounting/journal-entries/:id     - Get entry details
POST   /api/v1/accounting/journal-entries/:id/reverse  - Reverse entry
```

#### Reports
```
POST   /api/v1/accounting/reports/trial-balance   - Generate trial balance
POST   /api/v1/accounting/reports/income-statement  - Generate income statement
POST   /api/v1/accounting/reports/balance-sheet   - Generate balance sheet
POST   /api/v1/accounting/reports/cash-flow       - Generate cash flow statement
```

### Sales Service

#### Customers
```
GET    /api/v1/sales/customers                    - List customers
POST   /api/v1/sales/customers                    - Create customer
GET    /api/v1/sales/customers/:id                - Get customer details
PUT    /api/v1/sales/customers/:id                - Update customer
```

#### Invoices
```
GET    /api/v1/sales/invoices                     - List invoices
POST   /api/v1/sales/invoices                     - Create invoice
GET    /api/v1/sales/invoices/:id                 - Get invoice details
PUT    /api/v1/sales/invoices/:id                 - Update invoice
POST   /api/v1/sales/invoices/:id/send            - Send invoice
POST   /api/v1/sales/invoices/:id/payment         - Record payment
```

### Inventory Service

#### Products
```
GET    /api/v1/inventory/products                 - List products
POST   /api/v1/inventory/products                 - Create product
GET    /api/v1/inventory/products/:id             - Get product details
PUT    /api/v1/inventory/products/:id             - Update product
```

#### Stock
```
GET    /api/v1/inventory/stock/:productId         - Get stock levels
POST   /api/v1/inventory/stock/movement           - Record movement
GET    /api/v1/inventory/stock/movements          - List movements
```

#### Warehouses
```
GET    /api/v1/inventory/warehouses               - List warehouses
POST   /api/v1/inventory/warehouses               - Create warehouse
GET    /api/v1/inventory/warehouses/:id           - Get warehouse details
```

### Identity Service

#### Users
```
GET    /api/v1/identity/users                     - List users
POST   /api/v1/identity/users                     - Create user
GET    /api/v1/identity/users/:id                 - Get user details
PUT    /api/v1/identity/users/:id                 - Update user
DELETE /api/v1/identity/users/:id                 - Delete user
```

#### Roles
```
GET    /api/v1/identity/roles                     - List roles
POST   /api/v1/identity/roles                     - Create role
GET    /api/v1/identity/roles/:id                 - Get role details
PUT    /api/v1/identity/roles/:id                 - Update role
PUT    /api/v1/identity/roles/:id/permissions     - Update permissions
```

#### Permissions
```
GET    /api/v1/identity/permissions               - List permissions
```

## Error Codes

| Code | HTTP Status | Description |
|------|-------------|-------------|
| INVALID_TOKEN | 401 | JWT token is invalid or expired |
| UNAUTHORIZED | 403 | User lacks required permissions |
| NOT_FOUND | 404 | Resource not found |
| VALIDATION_ERROR | 400 | Request validation failed |
| CONFLICT | 409 | Resource already exists |
| INTERNAL_ERROR | 500 | Server error |
| SERVICE_UNAVAILABLE | 503 | Service is temporarily unavailable |

## Rate Limiting

API requests are rate-limited based on subscription plan:

- **Starter**: 100 requests/minute
- **Professional**: 500 requests/minute
- **Enterprise**: 2000 requests/minute

Rate limit headers:
```
X-RateLimit-Limit: 100
X-RateLimit-Remaining: 95
X-RateLimit-Reset: 1705321800
```

## Webhook Events

The API supports webhooks for real-time notifications:

### Event Types
- `invoice.created`
- `invoice.paid`
- `invoice.overdue`
- `order.created`
- `order.shipped`
- `stock.low`
- `user.created`
- `user.deleted`

### Webhook Headers
Webhooks include verification headers:
```
X-Webhook-Signature: sha256=...
X-Webhook-Id: webhook-uuid
X-Webhook-Timestamp: 1705321800
```

### Example Webhook Payload
```json
{
  "webhookId": "webhook-uuid",
  "eventType": "invoice.created",
  "timestamp": "2024-01-15T10:30:00Z",
  "data": {
    "invoiceId": "invoice-uuid",
    "customerId": "customer-uuid",
    "amount": 1000.00
  }
}
```

## SDK Usage

### JavaScript/TypeScript

```typescript
import { ERPClient } from '@erp/sdk';

const client = new ERPClient({
  apiUrl: 'https://api.erp.example.com',
  apiKey: 'your-api-key',
});

// Create invoice
const invoice = await client.sales.createInvoice({
  customerId: 'customer-uuid',
  items: [...],
  dueDate: new Date(),
});

// Get accounting reports
const report = await client.accounting.generateIncomeStatement({
  startDate: new Date('2024-01-01'),
  endDate: new Date('2024-01-31'),
});
```

## Changelog

### v1.0.0 (2024-01-15)
- Initial release
- Core services: Identity, Accounting, Sales, Inventory, Procurement, HR, Analytics

### v1.1.0 (planned)
- Webhook support
- Advanced reporting
- AI-powered insights

# API Documentation

## Base URL
```
http://localhost:3000/api
```

## Authentication

All endpoints except `/identity/register` and `/identity/login` require a Bearer token in the `Authorization` header:

```bash
Authorization: Bearer YOUR_JWT_TOKEN
```

---

## Identity Routes

### 1. Register User
**POST** `/identity/register`

Create a new user account in a **new tenant**. The tenant id is generated
server-side (a client-supplied one would allow joining an arbitrary tenant).
To add users to an existing tenant, use the authenticated
`POST /identity/users` endpoint. Passwords must be at least 8 characters.
Register and login are rate limited (10 attempts / 15 min per IP).

**Request:**
```json
{
  "email": "user@company.com",
  "password": "SecurePassword123!",
  "name": "John Doe"
}
```

**Response (201):**
```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "tenantId": "uuid (generated)",
    "email": "user@company.com",
    "name": "John Doe",
    "isActive": true,
    "createdAt": "2024-01-15T10:30:00Z"
  }
}
```

---

### 1b. Create User in Tenant (authenticated)
**POST** `/identity/users`

Create a user in the caller's tenant. Requires the `create:user` permission.

**Request:**
```json
{
  "email": "teammate@company.com",
  "password": "SecurePassword123!",
  "name": "Jane Doe"
}
```

---

### 2. Login
**POST** `/identity/login`

Authenticate user and receive JWT token.

**Request:**
```json
{
  "email": "user@company.com",
  "password": "SecurePassword123!"
}
```

**Response (200):**
```json
{
  "success": true,
  "data": {
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "user": {
      "id": "uuid",
      "email": "user@company.com",
      "name": "John Doe",
      "roles": ["admin", "accounting"]
    }
  }
}
```

**Token Structure (decoded):**
```json
{
  "userId": "uuid",
  "tenantId": "company-tenant-001",
  "email": "user@company.com",
  "roles": ["admin"],
  "permissions": ["create:invoice", "record:payment"],
  "iat": 1705316400,
  "exp": 1705402800
}
```

---

### 3. Create Role
**POST** `/identity/roles`

Create a new role. Requires `admin` role or `create:role` permission.

**Request:**
```json
{
  "name": "finance_manager",
  "description": "Finance department manager"
}
```

**Response (201):**
```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "tenantId": "company-tenant-001",
    "name": "finance_manager",
    "description": "Finance department manager",
    "createdAt": "2024-01-15T10:30:00Z"
  }
}
```

---

### 4. Assign Role to User
**POST** `/identity/users/:userId/roles/:roleId`

Assign a role to a user.

**Response (200):**
```json
{
  "success": true,
  "message": "Role assigned"
}
```

---

## Accounting Routes

### 5. Post Journal Entry
**POST** `/accounting/entries`

Create and post a journal entry. Must balance (debit = credit).

**Request:**
```json
{
  "entryDate": "2024-01-15",
  "description": "Office supplies purchase",
  "lineItems": [
    {
      "chartOfAccountId": "acct-supplies-uuid",
      "debit": 500.00,
      "credit": 0.00
    },
    {
      "chartOfAccountId": "acct-cash-uuid",
      "debit": 0.00,
      "credit": 500.00
    }
  ]
}
```

**Response (201):**
```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "tenantId": "company-tenant-001",
    "entryDate": "2024-01-15",
    "description": "Office supplies purchase",
    "status": "posted",
    "totalDebit": 500.00,
    "totalCredit": 500.00,
    "createdBy": "user-uuid",
    "postedAt": "2024-01-15T10:30:00Z",
    "createdAt": "2024-01-15T10:30:00Z"
  }
}
```

**Errors:**
- `400 Bad Request` - Debit != Credit
- `404 Not Found` - Account not found

---

### 6. Get Account Ledger
**GET** `/accounting/ledger/:accountId`

Get ledger entries for an account.

**Query Parameters:**
- `startDate` (optional): ISO date format
- `endDate` (optional): ISO date format

**Response (200):**
```json
{
  "success": true,
  "data": [
    {
      "id": "uuid",
      "accountId": "acct-uuid",
      "journalEntryId": "entry-uuid",
      "debit": 500.00,
      "credit": 0.00,
      "balance": 500.00,
      "createdAt": "2024-01-15T10:30:00Z"
    }
  ]
}
```

---

### 7. Get Trial Balance
**GET** `/accounting/trial-balance`

Get trial balance with all accounts and their debit/credit totals.

**Response (200):**
```json
{
  "success": true,
  "data": [
    {
      "id": "acct-uuid",
      "accountNumber": "1000",
      "accountName": "Cash",
      "accountType": "asset",
      "normalBalance": "debit",
      "totalDebit": 10000.00,
      "totalCredit": 5000.00
    },
    {
      "id": "acct-uuid",
      "accountNumber": "4000",
      "accountName": "Sales Revenue",
      "accountType": "income",
      "normalBalance": "credit",
      "totalDebit": 0.00,
      "totalCredit": 15000.00
    }
  ]
}
```

---

## Sales Routes

### 8. Create Customer
**POST** `/sales/customers`

Create a new customer. Requires `create:customer` permission.

**Request:**
```json
{
  "name": "Acme Corporation",
  "email": "contact@acme.com",
  "phone": "+1-555-0001"
}
```

**Response (201):**
```json
{
  "success": true,
  "data": {
    "id": "cust-uuid",
    "tenantId": "company-tenant-001",
    "name": "Acme Corporation",
    "email": "contact@acme.com",
    "phone": "+1-555-0001",
    "status": "active",
    "createdAt": "2024-01-15T10:30:00Z"
  }
}
```

---

### 9. Create Invoice
**POST** `/sales/invoices`

Create invoice with automatic journal entries and stock reservation. Requires `create:invoice` permission.

**Request:**
```json
{
  "customerId": "cust-uuid",
  "invoiceDate": "2024-01-15",
  "dueDate": "2024-02-15",
  "lineItems": [
    {
      "description": "Widget A - Premium",
      "quantity": 10,
      "unitPrice": 99.99,
      "productId": "prod-uuid",
      "warehouseId": "warehouse-main"
    },
    {
      "description": "Installation Service",
      "quantity": 1,
      "unitPrice": 500.00
    }
  ]
}
```

**Response (201):**
```json
{
  "success": true,
  "data": {
    "id": "inv-uuid",
    "tenantId": "company-tenant-001",
    "customerId": "cust-uuid",
    "invoiceNumber": "INV-1705316400",
    "invoiceDate": "2024-01-15",
    "dueDate": "2024-02-15",
    "subtotal": 1499.90,
    "tax": 149.99,
    "total": 1649.89,
    "status": "draft",
    "createdAt": "2024-01-15T10:30:00Z"
  }
}
```

**Side Effects:**
- Creates journal entry: DR Account Receivable, CR Sales Revenue
- Reserves stock for items with productId
- Enqueues email notification job

**Errors:**
- `400 Bad Request` - Insufficient stock
- `404 Not Found` - Customer/Product not found

---

### 10. Record Payment
**POST** `/sales/invoices/:invoiceId/payment`

Record payment for invoice. Updates AR and creates journal entry. Requires `record:payment` permission.

**Request:**
```json
{
  "amount": 1649.89,
  "paymentMethod": "bank_transfer"
}
```

**Response (200):**
```json
{
  "success": true,
  "message": "Payment recorded"
}
```

**Side Effects:**
- Updates invoice status to "paid"
- Creates journal entry: DR Cash, CR Account Receivable
- Emits `invoice.paid` event
- Releases stock reservation

---

### 11. Get Invoice
**GET** `/sales/invoices/:invoiceId`

Get invoice with line items.

**Response (200):**
```json
{
  "success": true,
  "data": {
    "id": "inv-uuid",
    "customerId": "cust-uuid",
    "invoiceNumber": "INV-1705316400",
    "total": 1649.89,
    "status": "draft",
    "lineItems": [
      {
        "id": "line-uuid",
        "description": "Widget A",
        "quantity": 10,
        "unitPrice": 99.99,
        "lineTotal": 999.90
      }
    ]
  }
}
```

---

## Inventory Routes

### 12. Get Stock Level
**GET** `/inventory/stock/:productId?warehouseId=warehouse-main`

Get current stock level for product.

**Query Parameters:**
- `warehouseId` (required): Warehouse ID

**Response (200):**
```json
{
  "success": true,
  "data": {
    "id": "stock-uuid",
    "tenantId": "company-tenant-001",
    "productId": "prod-uuid",
    "warehouseId": "warehouse-main",
    "quantity": 95,
    "reservedQuantity": 5,
    "lastUpdated": "2024-01-15T10:30:00Z"
  }
}
```

---

### 13. Record Stock Movement
**POST** `/inventory/movements`

Record stock in/out/adjustment/transfer. Requires `record:stock_movement` permission.

**Request:**
```json
{
  "productId": "prod-uuid",
  "warehouseId": "warehouse-main",
  "movementType": "in",
  "quantity": 50,
  "reference": {
    "type": "PO",
    "id": "po-12345"
  }
}
```

**Response (201):**
```json
{
  "success": true,
  "data": {
    "id": "move-uuid",
    "tenantId": "company-tenant-001",
    "productId": "prod-uuid",
    "warehouseId": "warehouse-main",
    "movementType": "in",
    "quantity": 50,
    "reference": {
      "type": "PO",
      "id": "po-12345"
    },
    "createdAt": "2024-01-15T10:30:00Z"
  }
}
```

**Movement Types:**
- `in` - Stock received (increases quantity)
- `out` - Stock issued (decreases quantity)
- `adjustment` - Count adjustment
- `transfer` - Movement between warehouses

---

### 14. Get Low Stock Warnings
**GET** `/inventory/low-stock`

Get all products below reorder point.

**Response (200):**
```json
{
  "success": true,
  "data": [
    {
      "productId": "prod-uuid",
      "warehouseId": "warehouse-main",
      "quantity": 5,
      "reorderPoint": 20,
      "shortfall": 15
    }
  ]
}
```

---

## Procurement Routes

### 15. Create Vendor
**POST** `/procurement/vendors`

Create vendor record. Requires `create:vendor` permission.

**Request:**
```json
{
  "name": "Premium Supplies Inc",
  "contactPerson": "John Smith",
  "email": "orders@premiumsupplies.com",
  "terms": "Net 30"
}
```

**Response (201):**
```json
{
  "success": true,
  "data": {
    "id": "vendor-uuid",
    "tenantId": "company-tenant-001",
    "name": "Premium Supplies Inc",
    "contactPerson": "John Smith",
    "email": "orders@premiumsupplies.com",
    "terms": "Net 30",
    "isActive": true,
    "createdAt": "2024-01-15T10:30:00Z"
  }
}
```

---

### 16. Create Purchase Order
**POST** `/procurement/purchase-orders`

Create PO with line items. Requires `create:purchase_order` permission.

**Request:**
```json
{
  "vendorId": "vendor-uuid",
  "items": [
    {
      "productId": "prod-uuid",
      "quantity": 50,
      "unitPrice": 25.00
    }
  ]
}
```

**Response (201):**
```json
{
  "success": true,
  "data": {
    "id": "po-uuid",
    "tenantId": "company-tenant-001",
    "vendorId": "vendor-uuid",
    "poNumber": "PO-1705316400",
    "total": 1250.00,
    "status": "draft",
    "createdAt": "2024-01-15T10:30:00Z"
  }
}
```

---

### 17. Receive Purchase Order
**POST** `/procurement/purchase-orders/:poId/receive`

Receive all items in PO. Creates stock movements and AP entry. Requires `receive:purchase_order` permission.

**Request:**
```json
{
  "warehouseId": "warehouse-main"
}
```

**Response (200):**
```json
{
  "success": true,
  "message": "PO received"
}
```

**Side Effects:**
- Updates PO status to "received"
- Creates stock in movements
- Updates stock levels
- Creates journal entry: DR Inventory, CR Accounts Payable

---

## HR Routes

### 18. Create Employee
**POST** `/hr/employees`

Create employee record. Requires `create:employee` permission.

**Request:**
```json
{
  "email": "john@company.com",
  "firstName": "John",
  "lastName": "Sales",
  "department": "Sales",
  "position": "Sales Representative",
  "salary": 50000.00
}
```

**Response (201):**
```json
{
  "success": true,
  "data": {
    "id": "emp-uuid",
    "tenantId": "company-tenant-001",
    "email": "john@company.com",
    "firstName": "John",
    "lastName": "Sales",
    "department": "Sales",
    "position": "Sales Representative",
    "salary": 50000.00,
    "status": "active",
    "hireDate": "2024-01-15",
    "createdAt": "2024-01-15T10:30:00Z"
  }
}
```

---

### 19. Request Leave
**POST** `/hr/leave`

Request leave. Requires `request:leave` permission.

**Request:**
```json
{
  "employeeId": "emp-uuid",
  "startDate": "2024-02-01",
  "endDate": "2024-02-10",
  "reason": "Personal leave"
}
```

**Response (201):**
```json
{
  "success": true,
  "data": {
    "id": "leave-uuid",
    "employeeId": "emp-uuid",
    "startDate": "2024-02-01",
    "endDate": "2024-02-10",
    "days": 10,
    "reason": "Personal leave",
    "status": "pending",
    "createdAt": "2024-01-15T10:30:00Z"
  }
}
```

---

### 20. Record Attendance
**POST** `/hr/attendance`

Record employee attendance. Requires `record:attendance` permission.

**Request:**
```json
{
  "employeeId": "emp-uuid",
  "date": "2024-01-15",
  "status": "present"
}
```

**Response (201):**
```json
{
  "success": true,
  "data": {
    "id": "att-uuid",
    "employeeId": "emp-uuid",
    "date": "2024-01-15",
    "status": "present",
    "createdAt": "2024-01-15T10:30:00Z"
  }
}
```

**Status Values:**
- `present`
- `absent`
- `leave`

---

### 21. Calculate Payroll
**POST** `/hr/payroll/calculate`

Calculate payroll for month. Requires `calculate:payroll` permission.

**Request:**
```json
{
  "month": "2024-01-01"
}
```

**Response (200):**
```json
{
  "success": true,
  "data": [
    {
      "id": "payroll-uuid",
      "employeeId": "emp-uuid",
      "month": "2024-01-01",
      "grossSalary": 4166.67,
      "tax": 625.00,
      "netSalary": 3541.67,
      "daysWorked": 20,
      "status": "calculated",
      "createdAt": "2024-01-31T14:30:00Z"
    }
  ]
}
```

---

## Analytics Routes

### 22. Get Revenue Report
**GET** `/analytics/revenue?startDate=2024-01-01&endDate=2024-01-31`

Get daily revenue breakdown.

**Query Parameters:**
- `startDate` (required): ISO date
- `endDate` (required): ISO date

**Response (200):**
```json
{
  "success": true,
  "data": [
    {
      "date": "2024-01-15",
      "revenue": 5000.00
    },
    {
      "date": "2024-01-16",
      "revenue": 3500.00
    }
  ]
}
```

---

### 23. Get Expense Report
**GET** `/analytics/expenses?startDate=2024-01-01&endDate=2024-01-31`

Get expense breakdown by category.

**Response (200):**
```json
{
  "success": true,
  "data": [
    {
      "date": "2024-01-15",
      "accountName": "Salaries & Wages",
      "amount": 2000.00
    },
    {
      "date": "2024-01-16",
      "accountName": "Office Supplies",
      "amount": 150.00
    }
  ]
}
```

---

### 24. Get Sales Summary
**GET** `/analytics/sales-summary?month=2024-01-01`

Get monthly sales totals.

**Query Parameters:**
- `month` (required): ISO date (day value ignored)

**Response (200):**
```json
{
  "success": true,
  "data": {
    "count": 145,
    "total": 45230.50
  }
}
```

---

### 25. Get Inventory Summary
**GET** `/analytics/inventory`

Get inventory by warehouse.

**Response (200):**
```json
{
  "success": true,
  "data": [
    {
      "warehouseId": "warehouse-main",
      "productCount": 45,
      "totalQuantity": 2350
    },
    {
      "warehouseId": "warehouse-secondary",
      "productCount": 30,
      "totalQuantity": 890
    }
  ]
}
```

---

### 26. Get Cash Flow
**GET** `/analytics/cash-flow?month=2024-01-01`

Get monthly cash flow.

**Query Parameters:**
- `month` (required): ISO date

**Response (200):**
```json
{
  "success": true,
  "data": {
    "inflows": 25000.00,
    "outflows": 18000.00,
    "netCashFlow": 7000.00
  }
}
```

---

## Error Responses

All endpoints return error responses in this format:

**401 Unauthorized:**
```json
{
  "success": false,
  "error": "Invalid or expired token"
}
```

**403 Forbidden:**
```json
{
  "success": false,
  "error": "Permission denied: create:invoice"
}
```

**404 Not Found:**
```json
{
  "success": false,
  "error": "Resource not found"
}
```

**400 Bad Request:**
```json
{
  "success": false,
  "error": "Debit (500) does not equal Credit (450)"
}
```

**500 Internal Server Error:**
```json
{
  "success": false,
  "error": "Internal server error"
}
```

---

## Rate Limiting

Currently no rate limiting. Consider implementing for production:

```typescript
import rateLimit from 'express-rate-limit';

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100 // limit each IP to 100 requests per windowMs
});

app.use('/api/', limiter);
```

---

## Pagination

For large result sets, implement pagination:

```
GET /api/sales/invoices?page=1&limit=50
```

Response includes:

```json
{
  "success": true,
  "data": [...],
  "pagination": {
    "page": 1,
    "limit": 50,
    "total": 250,
    "pages": 5
  }
}
```

---

## Webhooks

Optional future feature for real-time notifications:

```
POST /webhooks/subscribe
Body: {
  "event": "invoice.created",
  "url": "https://your-app.com/webhook"
}
```

---

## Testing

### cURL Examples

**Login and Get Token:**
```bash
TOKEN=$(curl -s -X POST http://localhost:3000/api/identity/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@erp.local","password":"Admin@123!"}' \
  | jq -r '.data.token')

echo "Token: $TOKEN"
```

**Create Invoice:**
```bash
curl -X POST http://localhost:3000/api/sales/invoices \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d @invoice.json
```

### Postman Collection

Import this [Postman collection](./postman-collection.json) for all endpoints with pre-configured requests.

---

## Rate Limiting (Optional)

```typescript
import rateLimit from 'express-rate-limit';

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100
});

app.use('/api/', limiter);
```

---

**Last Updated:** 2024-01-15  
**API Version:** 1.0.0

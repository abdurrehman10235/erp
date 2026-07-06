# Architecture Documentation

## System Design Overview

This ERP Platform follows a modular, event-driven microservices architecture designed for enterprise scale, multi-tenancy, and extensibility.

## Core Principles

### 1. **Modularity**
- Services are independently deployable and scalable
- Clear API boundaries between services
- Plugin system for extensibility

### 2. **Multi-Tenancy**
- Shared database with row-level security
- Tenant isolation at API and data layers
- Per-tenant configuration and customization

### 3. **Event-Driven**
- Services communicate via event bus (Kafka/NATS)
- Eventual consistency where appropriate
- Event sourcing for audit-critical operations

### 4. **Real-Time**
- WebSocket support for live updates
- Subscription model for data changes
- Optimistic updates on client side

### 5. **Financial Integrity**
- Immutable transaction journals
- Double-entry accounting principles
- Complete audit trails

## System Architecture Layers

```
┌─────────────────────────────────────────────────────┐
│            Client Layer (Web/Mobile)                │
├─────────────────────────────────────────────────────┤
│              API Gateway Layer                      │
│     (Auth, Rate Limiting, Request Validation)      │
├─────────────────────────────────────────────────────┤
│          Platform Services Layer                    │
├─────────────────────────────────────────────────────┤
│  Microservices   │   Event Bus   │   Shared Libs   │
├─────────────────────────────────────────────────────┤
│        Persistence & Infrastructure Layer           │
│   (DB, Cache, Storage, Message Queue)              │
└─────────────────────────────────────────────────────┘
```

## Service Catalog

### Platform Services (Tier 1)

#### API Gateway
- **Purpose**: Single entry point for all client requests
- **Technology**: Express.js / Kong
- **Key Features**:
  - JWT validation
  - Rate limiting
  - Request routing to backend services
  - API versioning
  - CORS handling

#### Identity Service
- **Purpose**: User and permission management
- **Technology**: Node.js + PostgreSQL
- **Key Entities**:
  - Users
  - Roles
  - Permissions (RBAC + ABAC)
  - Sessions
- **Events Emitted**:
  - UserCreated
  - PermissionGranted
  - SessionStarted

#### Tenant Service
- **Purpose**: Multi-tenant isolation and subscription management
- **Technology**: Node.js + PostgreSQL
- **Key Entities**:
  - Tenants
  - Subscription Plans
  - Features
  - Usage Metrics
- **Responsibilities**:
  - Tenant lifecycle management
  - Feature flag management
  - Billing integration

### Domain Services (Tier 2)

#### Accounting Service
- **Purpose**: Financial record keeping and reporting
- **Technology**: Node.js + PostgreSQL + Kafka
- **Key Concepts**:
  - Chart of Accounts (COA)
  - Journal Entries (immutable)
  - General Ledger
  - Financial Reports
- **Architecture**:
  ```
  Journal Entry (Event) 
    → Validate
    → Create Immutable Record
    → Update Ledger
    → Emit JournalEntryCreated
    → Publish to Reporting Service
  ```
- **Databases**:
  - Main: PostSQL (transactional)
  - Analytics: PostgreSQL (read-only replicas, materialized views)

#### Sales Service
- **Purpose**: Customer and order management
- **Technology**: Node.js + PostgreSQL
- **Key Entities**:
  - Customers
  - Quotes
  - Orders/Invoices
  - Line Items
- **Integrations**:
  - Payment gateway (Stripe, Square)
  - Accounting Service (Invoice → Journal Entry)
  - Inventory Service (Allocation)

#### Inventory Service
- **Purpose**: Stock management and warehouse operations
- **Technology**: Node.js + PostgreSQL
- **Key Entities**:
  - Products
  - Stock Levels
  - Warehouses
  - Movements
  - Reorder Points
- **Features**:
  - Real-time stock tracking
  - Multi-warehouse support
  - Automatic reorder notifications
  - Serial number tracking

#### Procurement Service
- **Purpose**: Vendor and purchase management
- **Technology**: Node.js + PostgreSQL
- **Key Entities**:
  - Vendors
  - Purchase Orders
  - Receipts
  - Invoice Matching (3-way)
- **Workflow**:
  - Create PO → Send to Vendor → Receive Goods → Receive Invoice → Match & Pay

#### HR Service
- **Purpose**: Human resources and payroll
- **Technology**: Node.js + PostgreSQL
- **Key Entities**:
  - Employees
  - Departments
  - Leave Requests
  - Payroll
  - Performance Reviews

#### Analytics Service
- **Purpose**: Business intelligence and reporting
- **Technology**: Node.js + PostgreSQL + Redis
- **Key Features**:
  - Real-time dashboards
  - Custom report builder
  - KPI aggregation
  - Data warehousing
  - ETL pipelines
- **Data Sources**:
  - Event stream from all services
  - Periodic batch jobs
  - Real-time subscriptions

### Shared Libraries

#### @erp/auth
- JWT generation and validation
- RBAC/ABAC enforcement
- OAuth2 integration
- Session management

#### @erp/event-bus
- Kafka/NATS abstraction layer
- Event publishing
- Event subscription
- Retry logic and dead-letter queues

#### @erp/cache
- Redis wrapper
- Cache invalidation strategies
- Session storage
- Rate limiting

#### @erp/logger
- Structured logging
- ELK stack integration
- Correlation ID tracking
- Performance metrics

#### @erp/database
- ORM (Objection.js)
- Migration tools (Knex)
- Connection pooling
- Read replica support

## Data Architecture

### Multi-Tenancy Strategy

**Approach**: Shared database with row-level security (RLS)

**Advantages**:
- Resource efficient
- Simplified DevOps
- Centralized backups
- Easier reporting across tenants

**Implementation**:
```sql
-- Every table has tenant_id
ALTER TABLE users ADD COLUMN tenant_id UUID NOT NULL;

-- Row-level security policy
CREATE POLICY tenant_isolation ON users
  USING (tenant_id = current_setting('app.current_tenant')::UUID);
```

### Financial Data Protection

```
Transaction Flow:
1. Debit Account Journal Entry (immutable, appended)
2. Credit Account Journal Entry (immutable, appended)
3. Update Account Balances (indexed for fast queries)
4. Emit JournalEntryCreated event
5. Archive to cold storage (after retention period)

No Updates: Only appends and reversals
No Deletes: Soft deletes with audit trail
```

### Read Performance Optimization

```
User Action → Write to Primary DB
              ↓
           (Event Published)
              ↓
         Read Replicas
              ↓
         Materialized Views
              ↓
         Redis Cache
              ↓
         (Fast Analytics Queries)
```

## Event-Driven Communication

### Event Flow Example: Invoice Creation

```
Sales Service: Invoice Created
  ↓
Event Bus
  ├→ Accounting Service: Creates journal entries (Debit AR, Credit Revenue)
  ├→ Inventory Service: Updates COGS and reserves stock
  ├→ Analytics Service: Updates revenue dashboard
  ├→ Notification Service: Sends invoice email
  └→ Integration Service: Posts to CRM/ERP
```

### Event Schema

```typescript
interface DomainEvent {
  eventId: string;           // UUID, unique
  eventType: string;         // e.g., "invoice.created"
  aggregateId: string;       // Entity ID
  aggregateType: string;     // Entity type
  tenantId: string;          // Tenant context
  timestamp: ISO8601;        // When occurred
  version: number;           // Event version
  payload: any;              // Event data
  userId: string;            // Who triggered
  correlationId: string;     // Trace ID
}
```

### Event Topics (Kafka)

```
erp.users.events             - User domain events
erp.accounting.events        - Accounting domain events
erp.sales.events            - Sales domain events
erp.inventory.events        - Inventory domain events
erp.procurement.events      - Procurement domain events
erp.hr.events               - HR domain events
erp.analytics.events        - Analytics events (read-only)
```

## Security Architecture

### Authentication Flow

```
Client Request with JWT token
  ↓
API Gateway validates token signature
  ↓
Extract user, tenant, permissions from token
  ↓
Set context: app.current_tenant, app.current_user
  ↓
Pass to service with context
  ↓
Service enforces RLS, RBAC, ABAC
```

### Authorization Model

**RBAC (Role-Based Access Control)**:
- User → Roles (many-to-many)
- Role → Permissions (many-to-many)
- Example: Admin, Finance Manager, Sales User

**ABAC (Attribute-Based Access Control)**:
- Fine-grained permissions based on attributes
- Example: Can only view invoices in my department
- Implemented at API and DB levels

### Data Isolation

```
Row-Level Security:
- PostgreSQL native RLS policies
- Enforce at database layer
- Tenant context passed in session variables

API-Level Validation:
- Tenant ID in JWT token
- Compare on every request
- Fail if mismatched

Cache Isolation:
- Redis keys include tenant_id
- Prevents cross-tenant data leaks
```

## Observability

### Logging Architecture

```
Application
  ↓
Winston Logger
  ↓
Elasticsearch
  ↓
Kibana
```

**Log Levels**:
- `error`: Critical issues requiring attention
- `warn`: Something unexpected but handled
- `info`: Key business events
- `debug`: Detailed application flow

**Log Context**:
- tenantId: Cross-tenant filtering
- userId: User-specific debugging
- correlationId: Request tracing
- service: Source service

### Metrics

**System Metrics** (Prometheus):
- Request rate (req/s)
- Response time (p50, p95, p99)
- Error rate
- Database connection pool
- Cache hit ratio

**Business Metrics**:
- Invoices created/day
- Revenue/hour
- Payment success rate
- Inventory turnover

### Distributed Tracing

```
Client Request
  ↓ (correlation ID: abc123)
API Gateway → trace event
  ↓
Identity Service → trace event
  ↓
Accounting Service → trace event
  ↓
Elasticsearch → aggregates all events

Trace View: See full request path, timing, errors
```

## Deployment Architecture

### Local Development (docker-compose)

```
docker-compose up
├── PostgreSQL
├── Redis
├── Kafka + Zookeeper
├── Elasticsearch + Kibana
├── Prometheus + Grafana
└── All Services (ts-node-dev with hot reload)
```

### Staging (Kubernetes)

```
EKS/GKE/Self-hosted Kubernetes
├── API Gateway (2-3 replicas, load balanced)
├── Services (2-3 replicas each, service discovery)
├── StatefulSet PostgreSQL (managed external)
├── StatefulSet Redis (managed external)
├── StatefulSet Kafka (managed external)
└── Monitoring stack (Prometheus, Grafana)
```

### Production (Kubernetes)

```
Multi-zone EKS/GKE
├── API Gateway (5-10 replicas, auto-scaling)
├── Services (3+ replicas, multi-zone, auto-scaling)
├── PostgreSQL (managed RDS/CloudSQL, multi-AZ, read replicas)
├── Redis (managed ElastiCache, cluster mode, multi-AZ)
├── Kafka (managed MSK, 3+ brokers, multi-AZ)
├── S3 (managed storage)
────────────────────────────────────────────
├── CloudFront CDN (assets)
├── WAF (DDoS protection)
├── VPC + NLB (network isolation)
└── Monitoring (CloudWatch, DataDog, or custom)
```

## Performance Optimization

### Caching Strategy

**Cache Layers**:
1. **Browser**: Static assets with long TTL
2. **CDN**: Cloudfront for media/assets
3. **API Response**: Redis cache for expensive queries
4. **Database**: Materialized views, indexes, read replicas

**Cache Invalidation**:
- Write-through: Update cache on write
- Event-driven: Invalidate on domain events
- TTL-based: Auto-expire after time period
- Manual: Admin dashboard cache clear

### Database Optimization

```
Queries
  ├→ Connection pooling (PgBouncer)
  ├→ Query analysis & indexing
  ├→ Partitioning (time-series data)
  ├→ Read replicas (reporting)
  └→ Caching layer

Transactions
  ├→ Optimistic locking (version checks)
  ├→ Distributed transactions (Saga pattern)
  ├→ Event sourcing (audit trail)
  └→ Two-phase commit (when needed)
```

### API Performance

**Response Optimization**:
- Field selection (GraphQL-like API)
- Pagination + cursor-based
- Compression (gzip/brotli)
- HTTP/2 server push

**Request Optimization**:
- Batch endpoints for multiple resources
- Async webhooks for long operations
- Server-sent events for live updates

## Plugin Architecture

### Plugin Types

1. **UI Plugins**: Add custom screens/components
2. **Service Plugins**: Extend domain services
3. **Integration Plugins**: External system connectors
4. **Report Plugins**: Custom report formats

### Plugin Loading

```
Service Startup
  ↓
Load plugin manifests from directory
  ↓
Validate plugin schema
  ↓
Initialize plugin hooks
  ↓
Register event subscribers
  ↓
Mount API endpoints
```

### Plugin Isolation

- Separate Node.js processes for untrusted plugins
- Resource limits (CPU, memory, network)
- Sandboxed API access
- Audit logging

## Disaster Recovery

### Backup Strategy

```
Hourly
├─ Database snapshots (incremental)
├─ File storage backups
└─ Configuration backups

Daily
├─ Full database export
├─ Cold storage archival
└─ Cross-region replication

Monthly
└─ Disaster recovery drill
```

### Failover Plan

```
Primary Region Down
  ↓
Detect (health check timeout)
  ↓
Failover DNS to secondary region
  ↓
Promote read replicas
  ↓
Restart services from backup
  ↓
Data sync from event log
```

## Future Enhancements

1. **GraphQL API** - Instead of REST (better bandwidth)
2. **AI/ML Layer** - Predictive analytics, anomaly detection
3. **Blockchain** - Supply chain transparency
4. **IoT Integration** - Real-time inventory from sensors
5. **Mobile-First** - React Native app
6. **Advanced Workflows** - Visual workflow designer
7. **White-label** - Rebrand for partners
8. **Marketplace** - Plugin and app marketplace

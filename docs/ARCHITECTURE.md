# Architectural Decision Records

## ADR-001: Modular Monolith Over Microservices

**Status:** ACCEPTED

**Context:**
The initial architecture proposal was a full microservices system with Kafka, Kubernetes, and independent service deployments. However, for the MVP phase, this creates unnecessary operational complexity while delaying core business logic implementation.

**Decision:**
Adopt a modular monolith architecture:
- Single code base with clear module boundaries
- Shared PostgreSQL database for ACID transactions
- In-process module communication via function calls
- Custom Redis-based event bus instead of Kafka
- Simple Redis queues for async processing
- Docker Compose for infrastructure (no Kubernetes)

**Rationale:**
1. **Financial Integrity** - ERP systems require strongly consistent transactions across modules (invoice → accounting)
2. **Development Speed** - No network calls, no distributed transaction problems
3. **Easier to Debug** - Full stack traces, simpler error handling
4. **Scalable to Services** - Clear module boundaries allow extraction to microservices later if needed
5. **Operational Simplicity** - Docker Compose is sufficient for MVP deployment

**Consequences:**
- **Positive**: Faster development, correct financial logic, easier debugging
- **Positive**: Single deployment unit, no service discovery complexity
- **Positive**: Transactional integrity across modules guaranteed
- **Negative**: Vertical scaling limits (single process memory)
- **Negative**: If one module crashes, whole app goes down
- **Mitigation**: Monitor and extract high-load modules to separate services as needed

**Timeline for Extraction:**
- **Phase 1 (MVP):** Monolith (target: 3 months)
- **Phase 2 (if needed):** Extract worker service (5-6 months)
- **Phase 3 (scale):** Extract analytics, AI, notifications to separate services (10+ months)

---

## ADR-002: Single PostgreSQL Database with Shared Schema

**Status:** ACCEPTED

**Context:**
Each module could have its own database for independence, but accounting systems require cross-module transactions (e.g., invoice affects revenue, AR, inventory simultaneously).

**Decision:**
- Single PostgreSQL instance
- All modules share schema (no database per service)
- Strong ACID transactionality
- Tenant ID on every table for multi-tenancy

**Rationale:**
1. **Atomicity** - A failed invoice update cannot partially affect ledger
2. **Data Consistency** - Debit = Credit constraint enforced in single transaction
3. **Query Speed** - No network latency for joins across modules
4. **Simpler to Deploy** - Single RDS instance vs multiple databases

**Consequences:**
- **Positive**: Financial integrity guaranteed
- **Positive**: Complex queries possible (e.g., AR aging report)
- **Negative**: Difficult to extract to separate services later
- **Mitigation**: Use clear schema organization (tables prefixed by module if desired)

**Migration Strategy** (if needed at 10+ million records):
1. Set up replica PostgreSQL instance
2. Implement dual-write pattern
3. Migrate one module at a time
4. Fall back to monolith if issues arise

---

## ADR-003: Redis Events + Queues Instead of Kafka

**Status:** ACCEPTED

**Context:**
Kafka provides durability, replay, and ordering. Redis provides speed and simplicity. For MVP, reliability > features.

**Decision:**
- Redis pub/sub for synchronous event broadcasting
- Redis lists for job queue (FIFO with retries)
- Custom queue implementation (no Bull)
- Events logged in database for audit

**Rationale:**
1. **Operational**: No need to manage Kafka cluster
2. **Code**: Simpler than Kafka client libraries
3. **Debugging**: Redis CLI tools are intuitive
4. **Cost**: No separate message queue service
5. **Speed**: Microsecond latency vs milliseconds

**Consequences:**
- **Positive**: Simple to understand and debug
- **Positive**: Zero DevOps overhead
- **Positive**: Very fast event processing
- **Negative**: No message history (for replay)
- **Negative**: Limited ordering guarantees (monolith compensates)
- **Mitigation**: Log all events to database for audit trail

**Upgrade Path** (if event replay needed):
1. Add Kafka alongside Redis
2. Dual-publish to both
3. Migrate consumers one at a time
4. Remove Redis pub/sub

---

## ADR-004: JWT for Authentication, RBAC for Authorization

**Status:** ACCEPTED

**Context:**
Need to identify users and control what they can do. Options: Session-based, JWT, OAuth2.

**Decision:**
- JWT tokens for stateless auth (issued on login)
- Bearer token in Authorization header
- Roles and Permissions in JWT claims
- RBAC middleware on routes

**Rationale:**
1. **Stateless** - No session store needed
2. **Scalable** - Each service validates without asking auth service
3. **Simple** - No additional service to maintain
4. **Standard** - Well-understood, widely supported

**Token Contents:**
```json
{
  "userId": "uuid",
  "tenantId": "tenant-id",
  "roles": ["accounting", "admin"],
  "permissions": ["create:invoice", "record:payment"],
  "iat": 1705316400,
  "exp": 1705402800
}
```

**Consequences:**
- **Positive**: No authentication service needed
- **Positive**: Works across multiple server instances
- **Positive**: Permissions are in-request (no DB lookups)
- **Negative**: No easy way to revoke token before expiry
- **Mitigation**: Add token blacklist in Redis if needed

---

## ADR-005: TypeScript + Express.js for Backend

**Status:** ACCEPTED

**Context:**
Need to build REST API quickly with type safety. Options: Python (Django), Go (Gin), Node (Express), Ruby (Rails).

**Decision:**
- TypeScript for type safety and developer experience
- Express.js for minimal framework overhead
- Objection.js + Knex for ORM and migrations

**Rationale:**
1. **Consistency** - Same language for backend and frontend
2. **Type Safety** - Catch errors at compile time
3. **Productivity** - Rich ecosystem of libraries
4. **Hiring** - More developers comfortable with Node
5. **Minimal** - Express.js has low learning curve

**Consequences:**
- **Positive**: Type safety across app
- **Positive**: Large ecosystem (npm packages)
- **Positive**: Shared types between frontend and backend
- **Negative**: Performance lags compiled languages (Go, Rust)
- **Mitigation**: Use fastify if performance becomes issue

---

## ADR-006: Next.js + React for Frontend

**Status:** ACCEPTED

**Context:**
Need modern, responsive UI with rapid development. Options: React (Vite), Vue, Svelte.

**Decision:**
- Next.js for full-stack framework
- React for component library
- Tailwind CSS for styling
- TypeScript for type safety

**Rationale:**
1. **Consistency** - Same TypeScript across full stack
2. **Server Components** - Reduce JavaScript shipped to client
3. **Built-in** - Routing, API routes, optimizations
4. **Modern** - React ecosystem is largest

**Consequences:**
- **Positive**: Full-stack TypeScript
- **Positive**: Fast page loads with server rendering
- **Positive**: Vercel deployment is easy
- **Negative**: Larger learning curve than plain React

---

## ADR-007: UUID Primary Keys Instead of Sequential IDs

**Status:** ACCEPTED

**Context:**
Need to identify records uniquely. Options: Auto-increment integers, UUIDs, slugs.

**Decision:**
- UUID v4 for all primary keys
- Generated in application (not database)
- Immutable

**Rationale:**
1. **Distributed** - Can generate IDs in any system
2. **Privacy** - Can't guess IDs by incrementing
3. **Merge** - Easy to combine data from different sources
4. **Sharding** - No coordination needed

**Consequences:**
- **Positive**: Decentralized ID generation
- **Positive**: No accidental data exposure
- **Negative**: Larger index size (16 bytes vs 4-8 bytes)
- **Negative**: Slightly slower lookups
- **Mitigation**: PostgreSQL optimizes UUID indexing

---

## ADR-008: Tenant ID on Every Table

**Status:** ACCEPTED

**Context:**
Support multiple customers (tenants). Options: Separate database, separate schema, tenant column.

**Decision:**
- Single database, single schema
- `tenant_id` column on every table
- Middleware enforces tenant isolation

**Rationale:**
1. **Operational** - Single database backup/restore
2. **Cost** - No need for 100s of databases
3. **Flexible** - Easy to implement data sharing later

**Consequences:**
- **Positive**: Operational simplicity
- **Positive**: Lower cost
- **Positive**: No risk of cross-tenant data leakage
- **Negative**: Need to remember to add tenant filter to every query
- **Mitigation**: Enforce with query builder/ORM queries

---

## ADR-009: Immutable Journal Entries (No Deletion)

**Status:** ACCEPTED

**Context:**
Accounting principle: journal entries are permanent records for audit trail. Need to correct mistakes.

**Decision:**
- Journal entries cannot be deleted
- Can only be reversed (offsetting entry created)
- Status field tracks lifecycle: `draft` → `posted` → `reversed`

**Rationale:**
1. **Auditability** - Every correction is visible
2. **Compliance** - Meets accounting standards
3. **Debugging** - Can trace all changes to ledger
4. **Reversibility** - Can undo without data loss

**Implementation:**
- No DELETE permission on journal_entries table
- Reverse operation: create new entry with opposite debit/credit
- Original entry marked as `reversed`

**Consequences:**
- **Positive**: Perfect audit trail
- **Positive**: Compliant with accounting standards
- **Positive**: Easy to undo mistakes
- **Negative**: More database disk usage (no deletions)
- **Negative**: Slightly more complex query logic

---

## ADR-010: Custom Redis Queue Instead of Bull/BullMQ

**Status:** ACCEPTED

**Context:**
Need simple job queue for async processing (sending emails, generating reports). Options: Bull, BullMQ, RQ, Celery.

**Decision:**
- Custom Redis queue implementation
- FIFO queue with retry logic
- Simple JSON storage
- No external job queue library

**Rationale:**
1. **Learning** - Team learns exact implementation
2. **Simple** - Job queue is simple concept (enqueue, dequeue, retry)
3. **Control** - Full control over retry logic, logging
4. **Dependency** - One less npm package
5. **Debugging** - Redis CLI shows exact state

**Consequences:**
- **Positive**: Small, understandable code
- **Positive**: No hidden behaviors
- **Positive**: Can customize retry strategy
- **Negative**: No UI for monitoring jobs
- **Negative**: No scheduled jobs (cron)
- **Mitigation**: Add Bull later if complexity grows

**Future Upgrade Path** (if needed):
```bash
npm install bull
# Slowly migrate tasks from Redis queue to Bull
# Bull wrapper can delegate to custom queue initially
```

---

## ADR-011: Docker Compose for Local Development and Deployment

**Status:** ACCEPTED

**Context:**
Need orchestration for PostgreSQL, Redis, Backend, Worker. Options: Docker Compose, Kubernetes, systemd, manual VMs.

**Decision:**
- Docker Compose for development
- Docker Compose for MVP deployment
- PostgreSQL container
- Redis container
- Backend container
- Worker container

**Rationale:**
1. **Simplicity** - Single compose file defines everything
2. **Reproducibility** - Same environment for all developers
3. **Deployment** - Works on any Docker host
4. **Scalability** - Easy to upgrade to Kubernetes later

**Consequences:**
- **Positive**: Consistent environment for all
- **Positive**: Easy to add new services
- **Positive**: Docker images are portable
- **Negative**: Single machine limit (no multi-node)
- **Roadmap**: Kubernetes when load testing shows needed

---

## ADR-012: Seed Script for Demo Data

**Status:** ACCEPTED

**Context:**
New developers and demos need sample data. Options: SQL dump, script, fixture library.

**Decision:**
- TypeScript seed script (`src/seed.ts`)
- Creates demo tenant, users, accounts, products, customers
- Run with `npm run seed`

**Rationale:**
1. **TypeScript** - Same language as app
2. **Repeatable** - Can reset database cleanly
3. **Visible** - Code shows what data is created
4. **Documented** - Help text shows credentials

**Consequences:**
- **Positive**: New developer can get started in 5 minutes
- **Positive**: Demo data is realistic
- **Positive**: Easy to extend with more data

---

## Future Decisions to Make

### ADR-013: Event Sourcing (TBD)
- Store all events immutably
- Replay events to rebuild state
- Use for audit trail
- **Decision Point**: When implementing analytics module

### ADR-014: Caching Strategy (TBD)
- Redis cache for slowly-changing data (chart of accounts)
- Cache invalidation on updates
- **Decision Point**: When performance testing shows bottleneck

### ADR-015: Search Engine (TBD)
- Elasticsearch for full-text search
- Sync from PostgreSQL
- For invoice/customer search
- **Decision Point**: When dataset > 100k records

### ADR-016: Machine Learning (TBD)
- Separate FastAPI service for predictions
- Cash flow forecasting
- Anomaly detection
- **Decision Point**: After core flows working

---

## Revision History

| Date | Change | Author |
|------|--------|--------|
| 2024-01-15 | Initial ADRs for MVP architecture | ERP Team |


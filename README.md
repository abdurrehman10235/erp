# ERP Platform

> A multi-tenant ERP system built as a modular monolith: one Express backend with seven business modules, a Redis-backed event bus and job queue, and a Next.js frontend.

## Architecture

```
┌───────────────────────────────────────────────┐
│        Next.js Web App (frontend/apps/web)    │
├───────────────────────────────────────────────┤
│         Express API  (backend/core)           │
│  identity │ accounting │ sales │ inventory    │
│  procurement │ hr │ analytics                 │
├───────────────────────────────────────────────┤
│  Event Bus + Job Queue (Redis)                │
│      └── Worker process (backend/worker)      │
├───────────────────────────────────────────────┤
│              PostgreSQL                       │
└───────────────────────────────────────────────┘
```

Modules live in one codebase with clear boundaries and communicate in-process or
through Redis events/jobs. See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the
decision records behind this design.

## Project Structure

```
erp/
├── backend/
│   ├── core/               # Express API — modular monolith
│   │   └── src/
│   │       ├── modules/    # identity, accounting, sales, inventory,
│   │       │               # procurement, hr, analytics
│   │       ├── shared/     # database (Knex), event bus, queue, auth middleware
│   │       ├── api/        # route wiring
│   │       ├── server.ts   # entry point
│   │       └── seed.ts     # demo data
│   ├── worker/             # Async job processor (Redis queue)
│   └── shared/             # Cross-service types
├── frontend/
│   ├── apps/web/           # Next.js app (login, dashboard, invoices, inventory)
│   └── packages/           # ui (components), sdk (API client)
├── docs/                   # API reference, architecture ADRs, quickstart
└── docker-compose.yml      # Postgres + Redis + backend + worker
```

## Quick Start

Prerequisites: Node.js 18+, Docker.

```bash
git clone https://github.com/abdurrehman10235/erp.git
cd erp
npm install

# JWT_SECRET is required — the server refuses to start without it
echo "JWT_SECRET=$(openssl rand -hex 32)" > .env

# Start Postgres, Redis, backend, and worker
npm run docker:up

# Run migrations and load demo data
docker compose exec backend npm run migrate
docker compose exec backend npm run seed
```

- API: http://localhost:3000/api (health check at `/api/health`)
- Web app: `npm run dev:frontend` → http://localhost:3001 (or next free port)
- Demo login: `admin@erp.local` / `Admin@123!`

For local development without Docker for the app itself:

```bash
npm run dev            # backend core + worker (needs Postgres/Redis running)
npm run dev:all        # backend + worker + frontend
```

The full walkthrough (seeding, curl examples, troubleshooting) is in
[docs/QUICKSTART.md](docs/QUICKSTART.md).

## Modules

| Module | What it does |
|--------|--------------|
| **identity** | Users, roles, permissions (RBAC), JWT login |
| **accounting** | Chart of accounts, double-entry journals (append-only, reversals instead of edits), trial balance |
| **sales** | Customers, invoices with line items, payments |
| **inventory** | Stock levels, movements, reservations, low-stock alerts |
| **procurement** | Vendors, purchase orders, receiving into stock |
| **hr** | Employees, leave, attendance, payroll calculation |
| **analytics** | Revenue/expense reports, sales summary, cash flow |

Every table carries a `tenant_id` and every query is tenant-scoped; permissions are
enforced per-route via JWT claims. Full endpoint reference: [docs/API.md](docs/API.md).

## Development

```bash
npm run build          # compile backend/core and backend/worker
npm run test           # jest (backend/core)
npm run lint           # eslint (backend/core)
npm run migrate        # run database migrations
npm run docker:logs    # tail compose logs
```

CI (GitHub Actions) installs and builds on every push/PR to `main`.

## Roadmap

Not yet implemented, in rough order of interest:

- Real worker job handlers (email via nodemailer, report generation)
- Decimal-safe money handling end to end
- Test suite (Jest is wired up; no tests yet)
- Token refresh + permission revocation
- Mobile app and plugin system

## License

Proprietary — all rights reserved.

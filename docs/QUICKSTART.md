# Quick Start Guide

## 5-Minute Setup

### 1. Clone & Install
```bash
git clone https://github.com/org/erp.git
cd erp
npm install
```

### 2. Configure Environment
```bash
cp .env.example .env.local
```

### 3. Start Infrastructure
```bash
npm run docker:up
```

Wait for all services to be healthy (2-3 minutes).

### 4. Run Development Server
```bash
npm run dev
```

### 5. Access Applications
- **Web App**: http://localhost:3000
- **API**: http://localhost:3001
- **Logs**: http://localhost:5601 (Kibana)
- **Metrics**: http://localhost:3001 (Grafana)

## Default Credentials

```
User: admin@erp.local
Password: admin123
```

## Common Commands

### Development
```bash
# Start all services
npm run dev

# Run specific service
npm run dev --filter=accounting-service

# Run tests
npm run test

# Run tests in watch mode
npm run test -- --watch

# Lint code
npm run lint

# Format code
npm run format
```

### Database
```bash
# Run migrations
npm run migrate

# Rollback migrations
npm run migrate:rollback

# Create new migration
npm run migrate:make <name>
```

### Docker
```bash
# Start infrastructure
npm run docker:up

# Stop infrastructure
npm run docker:down

# View logs
npm run docker:logs
```

### Building
```bash
# Build all services
npm run build

# Build specific service
npm run build --filter=@erp/api-gateway

# Build Docker images
docker-compose -f infra/docker-compose.yml build
```

## Project Structure

- **backend/services/** - Microservices (API Gateway, Identity, Accounting, Sales, Inventory, Procurement, HR, Analytics)
- **backend/libs/** - Shared libraries (Auth, Event Bus, Cache, Logger, Database)
- **frontend/apps/** - Web and Mobile applications
- **frontend/packages/** - UI components and SDK
- **infra/** - Docker, Kubernetes, and Infrastructure configs
- **docs/** - Architecture and API documentation

## Key Files

- `package.json` - Root package with workspace configuration
- `tsconfig.json` - TypeScript configuration
- `.env.example` - Environment template
- `turbo.json` - Monorepo build configuration
- `infra/docker-compose.yml` - Local development services

## Troubleshooting

### Port Already in Use
```bash
# Find process using port
lsof -i :3000

# Kill process
kill -9 <PID>
```

### Docker Services Won't Start
```bash
# Check Docker daemon
docker ps

# Remove old containers
docker-compose -f infra/docker-compose.yml down -v

# Start fresh
npm run docker:up
```

### npm install fails
```bash
# Clear cache
npm cache clean --force

# Delete node_modules
rm -rf node_modules

# Reinstall
npm install
```

### Database Connection Error
```bash
# Check PostgreSQL is running
docker ps | grep postgres

# Check connection string
echo $DATABASE_URL

# Test connection
psql $DATABASE_URL
```

## Next Steps

1. Read [ARCHITECTURE.md](./ARCHITECTURE.md) for system design
2. Check [API.md](./API.md) for API documentation
3. Follow [DEPLOYMENT.md](./DEPLOYMENT.md) for production deployment
4. Review service-specific README files for detailed information

## Support

- **Documentation**: Check the `docs/` folder
- **Issues**: GitHub Issues
- **Email**: support@erp.example.com
- **Slack**: [Join workspace](https://erp-platform.slack.com)

## IDE Setup

### VS Code Extensions (Recommended)

- **REST Client** - Test API endpoints
- **Thunder Client** - Alternative REST client
- **Prettier** - Code formatter
- **ESLint** - Linter
- **TypeScript Vue Plugin** - Vue support
- **Thunder Client** - Test APIs
- **Docker** - Docker support
- **Kubernetes** - K8s support

### VS Code Settings

Create `.vscode/settings.json`:
```json
{
  "editor.defaultFormatter": "esbenp.prettier-vscode",
  "editor.formatOnSave": true,
  "editor.codeActionsOnSave": {
    "source.fixAll.eslint": true
  },
  "search.exclude": {
    "node_modules": true,
    "dist": true
  }
}
```

## Performance Tips

1. **Use TypeScript's strict mode** - Catch errors early
2. **Enable hot reload** - `ts-node-dev` watches files
3. **Use Redis cache** - For frequently accessed data
4. **Index database columns** - For common queries
5. **Use read replicas** - For reporting queries

## Architecture Quick Reference

```
Request Flow:
Client → API Gateway → Service → Database
              ↓            ↓
         (Auth Check) (Event Bus)
              ↓            ↓
         (Logging)    (Cache/Queue)

Data Flow:
Service A (Event) → Event Bus → Service B (Subscribe)
                                    ↓
                              Update Cache
                              Update Database
```

## Production Checklist

Before deploying to production:

- [ ] All tests passing
- [ ] No TypeScript errors
- [ ] Environment variables configured
- [ ] Database backups enabled
- [ ] SSL/TLS certificates installed
- [ ] Monitoring & alerts configured
- [ ] Rate limiting enabled
- [ ] Secrets manager integrated
- [ ] Disaster recovery plan in place
- [ ] Team trained on deployment process

---

**Happy building! 🚀**

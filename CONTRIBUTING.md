# Contributing Guide

Thank you for contributing to the ERP Platform! This guide will help you understand our development process.

## Code of Conduct

We are committed to providing a welcoming and inspiring community for all. Please read and follow our [Code of Conduct](./CODE_OF_CONDUCT.md).

## Getting Started

1. Fork the repository
2. Clone your fork: `git clone https://github.com/yourname/erp.git`
3. Add upstream: `git remote add upstream https://github.com/org/erp.git`
4. Create a branch: `git checkout -b feature/my-feature`

## Development Setup

See [QUICKSTART.md](./docs/QUICKSTART.md) for local setup instructions.

## Coding Standards

### TypeScript

- Use strict TypeScript mode
- Add explicit return types for functions
- Use interfaces for object shapes
- Avoid `any` types

```typescript
// Good
function getUserById(id: string): Promise<User | null> {
  return db.users.findOne({ id });
}

// Avoid
function getUser(id) {
  return db.users.findOne({ id });
}
```

### Naming Conventions

- Services: `*Service` (e.g., `AccountingService`)
- Components: PascalCase (e.g., `InvoiceForm`)
- Types/Interfaces: `I*` prefix (e.g., `IInvoice`)
- Constants: UPPER_SNAKE_CASE
- Files: kebab-case (e.g., `invoice-service.ts`)

### Code Organization

```
service/
├── src/
│   ├── domain/          # Business logic
│   ├── application/     # Use cases
│   ├── infrastructure/  # External services
│   ├── presentation/    # API endpoints
│   └── index.ts         # Entry point
├── tests/
├── config/
└── package.json
```

## Git Workflow

### Branch Naming

```
feature/description      # New feature
bugfix/description       # Bug fix
refactor/description     # Code refactoring
docs/description         # Documentation
```

### Commit Messages

Follow [Conventional Commits](https://www.conventionalcommits.org/):

```
type(scope): subject

body

footer
```

Types:
- `feat`: A new feature
- `fix`: A bug fix
- `docs`: Documentation changes
- `style`: Code style changes (no logic changes)
- `refactor`: Code refactoring
- `perf`: Performance improvements
- `test`: Adding or updating tests
- `chore`: Build/dependency updates

Examples:

```
feat(accounting): add journal entry reversal

- Implement reversal endpoint
- Add validation for reversible entries
- Update tests

Closes #123
```

```
fix(inventory): fix stock calculation for transfers

The stock calculation was not accounting for in-transit inventory.

Fixes #456
```

## Pull Request Process

1. **Create PR Early**: Open a draft PR as soon as possible
2. **Add Description**: Link related issues, describe changes
3. **Pass Checks**: All tests and lints must pass
4. **Request Review**: Ask 2+ team members to review
5. **Address Feedback**: Respond to comments and make updates
6. **Merge**: Squash commits and merge to develop/main

### PR Checklist

Before submitting:

- [ ] Code follows style guidelines
- [ ] Tests added/updated
- [ ] Documentation updated
- [ ] No breaking changes (or documented)
- [ ] TypeScript errors resolved
- [ ] Linter passes
- [ ] Changelog updated

## Testing

### Unit Tests

Write unit tests for business logic:

```typescript
describe('AccountingService', () => {
  let service: AccountingService;

  beforeEach(() => {
    service = new AccountingService();
  });

  it('should create a journal entry with balanced debits and credits', () => {
    const entry = service.createJournalEntry({
      description: 'Test',
      lineItems: [
        { accountId: '1', debit: 100 },
        { accountId: '2', credit: 100 },
      ],
    });
    
    expect(entry.status).toBe('posted');
    expect(entry.totalDebit).toBe(100);
    expect(entry.totalCredit).toBe(100);
  });
});
```

### Integration Tests

Test service interactions:

```typescript
describe('Sales to Accounting Integration', () => {
  it('should emit journal entry event when invoice is created', async () => {
    const invoice = await salesService.createInvoice({...});
    
    await waitFor(() => {
      const journalEntry = accountingService.findByReference('invoice', invoice.id);
      expect(journalEntry).toBeTruthy();
    });
  });
});
```

### Running Tests

```bash
# Run all tests
npm run test

# Run specific service
npm run test --filter=accounting-service

# Watch mode
npm run test -- --watch

# Coverage
npm run test -- --coverage
```

## Code Review Checklist

When reviewing code, check for:

- [ ] Code quality (readability, maintainability)
- [ ] Test coverage (new code has tests)
- [ ] Type safety (no `any` types)
- [ ] Error handling (proper error messages)
- [ ] Performance (no N+1 queries, etc.)
- [ ] Security (no SQL injection, XSS, etc.)
- [ ] Documentation (comments for complex logic)
- [ ] Backwards compatibility (no breaking changes)

## Documentation

### Code Comments

Use JSDoc for complex functions:

```typescript
/**
 * Creates a general ledger report for the specified date range
 * @param tenantId - The tenant ID
 * @param startDate - Report start date
 * @param endDate - Report end date
 * @returns The ledger report
 * @throws {InvalidDateRange} If startDate > endDate
 */
async function generateLedgerReport(
  tenantId: string,
  startDate: Date,
  endDate: Date,
): Promise<LedgerReport> {
  // ...
}
```

### README Files

Each service should have a README with:

- Service description
- Key responsibilities
- Environment variables
- How to run/test
- Key files/concepts

## Performance Guidelines

- **Database**: Use indexes for commonly filtered columns
- **Caching**: Cache expensive computations with appropriate TTL
- **Pagination**: Always paginate list endpoints
- **API Responses**: Only include necessary fields
- **Async Operations**: Use queues for long-running tasks

## Security Guidelines

- **Validation**: Validate all inputs
- **Authentication**: Verify JWT tokens
- **Authorization**: Check permissions for all operations
- **Data Isolation**: Enforce tenant isolation at DB level
- **Secrets**: Never commit API keys or passwords
- **Logging**: Don't log sensitive data
- **SQL Injection**: Use parameterized queries
- **XSS Prevention**: Sanitize user input in frontend

## Release Process

1. Update version in `package.json`: `npm version major|minor|patch`
2. Update `CHANGELOG.md`
3. Create annotated tag: `git tag -a v1.0.0 -m "Release v1.0.0"`
4. Push tag: `git push origin v1.0.0`
5. GitHub Actions automatically builds and deploys

## Troubleshooting

### Common Issues

**TypeScript errors:**
```bash
# Rebuild TypeScript
npm run build

# Check for circular dependencies
npm ls
```

**Test failures:**
```bash
# Clear test cache
npm test -- --clearCache

# Run single test
npm test -- --testNamePattern="my test"
```

**Dependency conflicts:**
```bash
# Clean install
rm -rf node_modules package-lock.json
npm install
```

## Useful Resources

- [TypeScript Handbook](https://www.typescriptlang.org/docs/)
- [Express.js Guide](https://expressjs.com/)
- [PostgreSQL Documentation](https://www.postgresql.org/docs/)
- [React Documentation](https://react.dev/)
- [Kubernetes Documentation](https://kubernetes.io/docs/)

## Questions?

- Open a discussion on GitHub
- Join our Slack workspace
- Email: dev@erp.example.com

---

**Thank you for contributing! 🙏**

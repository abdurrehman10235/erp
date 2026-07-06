/**
 * Identity module tests
 * Runs against a real Postgres database (TEST_DATABASE_URL, default erp_test).
 */

import { initializeDatabase, getDB } from '../../shared/database';
import { up as migrateUp, down as migrateDown } from '../../shared/database/migrations';
import { IdentityService } from './index';
import { v4 as uuid } from 'uuid';

const TEST_DATABASE_URL =
  process.env.TEST_DATABASE_URL || 'postgresql://localhost:5432/erp_test';

const TENANT = uuid();

describe('IdentityService', () => {
  let service: IdentityService;

  beforeAll(async () => {
    const db = initializeDatabase(TEST_DATABASE_URL);
    await migrateDown(db as any);
    await migrateUp(db as any);
    service = new IdentityService('test-secret');
  });

  afterAll(async () => {
    await getDB().destroy();
  });

  it('creates a user without leaking the password hash', async () => {
    const user: any = await service.createUser(TENANT, 'a@example.com', 'Passw0rd!', 'Alice');
    expect(user.email).toBe('a@example.com');
    expect(user.passwordHash).toBeUndefined();
    expect(user.password_hash).toBeUndefined();
  });

  it('authenticates with correct credentials and embeds roles/permissions', async () => {
    await service.createUser(TENANT, 'b@example.com', 'Passw0rd!', 'Bob');
    const result = await service.authenticate('b@example.com', 'Passw0rd!');

    expect(result).not.toBeNull();
    expect(result!.token).toBeTruthy();
    expect((result!.user as any).password_hash).toBeUndefined();
  });

  it('rejects wrong passwords', async () => {
    const result = await service.authenticate('b@example.com', 'wrong-password');
    expect(result).toBeNull();
  });

  it('rejects deactivated users', async () => {
    const user: any = await service.createUser(TENANT, 'c@example.com', 'Passw0rd!', 'Carol');
    await getDB()('users').where({ id: user.id }).update({ is_active: false });

    const result = await service.authenticate('c@example.com', 'Passw0rd!');
    expect(result).toBeNull();
  });

  it('assigns roles and permissions that show up on next login', async () => {
    const user: any = await service.createUser(TENANT, 'd@example.com', 'Passw0rd!', 'Dave');
    const role = await service.createRole(TENANT, 'accountant', 'Posts entries');
    const permission = await service.createPermission(TENANT, 'create:journal_entry', 'Post journal entries');

    await service.assignPermissionToRole(role.id as any, permission.id as any);
    await service.assignRoleToUser(TENANT, user.id, role.id as any);

    const result = await service.authenticate('d@example.com', 'Passw0rd!');
    expect(result).not.toBeNull();

    const payload = JSON.parse(Buffer.from(result!.token.split('.')[1], 'base64url').toString());
    expect(payload.roles).toContain('accountant');
    expect(payload.permissions).toContain('create:journal_entry');
  });
});

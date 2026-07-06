/**
 * Database Connection & Models
 * Single PostgreSQL instance, shared schema
 */

import { Model } from 'objection';
import knex from 'knex';
import { Pool } from 'pg';

let knexInstance: ReturnType<typeof knex>;

export function initializeDatabase(connectionString: string) {
  knexInstance = knex({
    client: 'pg',
    connection: connectionString,
    pool: { min: 2, max: 20 },
  });

  Model.knex(knexInstance);
  return knexInstance;
}

export function getDB() {
  return knexInstance;
}

// Base model (extends Objection Model)
export class BaseModel extends Model {
  static get tableName() {
    return '';
  }

  static get idColumn() {
    return 'id';
  }

  id: string = '';
  createdAt: Date = new Date();
  updatedAt: Date = new Date();
}

// Migration setup
export async function runMigrations() {
  if (!knexInstance) throw new Error('Database not initialized');

  try {
    const [batch, migrations] = await knexInstance.migrate.latest();
    console.log(`Ran ${migrations.length} migrations`);
  } catch (error) {
    console.error('Migration error:', error);
    throw error;
  }
}

export default { initializeDatabase, getDB, runMigrations };

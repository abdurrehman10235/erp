/**
 * Database Connection & Models
 * Single PostgreSQL instance, shared schema
 */
import { Model } from 'objection';
export declare function initializeDatabase(connectionString: string): import("knex").Knex<{}, unknown>;
export declare function getDB(): import("knex").Knex<{}, unknown>;
export declare class BaseModel extends Model {
    static get tableName(): string;
    static get idColumn(): string;
    id: string;
    createdAt: Date;
    updatedAt: Date;
}
export declare function runMigrations(): Promise<void>;
declare const _default: {
    initializeDatabase: typeof initializeDatabase;
    getDB: typeof getDB;
    runMigrations: typeof runMigrations;
};
export default _default;
//# sourceMappingURL=index.d.ts.map
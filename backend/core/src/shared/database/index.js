"use strict";
/**
 * Database Connection & Models
 * Single PostgreSQL instance, shared schema
 */
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.BaseModel = void 0;
exports.initializeDatabase = initializeDatabase;
exports.getDB = getDB;
exports.runMigrations = runMigrations;
const objection_1 = require("objection");
const knex_1 = __importDefault(require("knex"));
let knexInstance;
function initializeDatabase(connectionString) {
    knexInstance = (0, knex_1.default)({
        client: 'pg',
        connection: connectionString,
        pool: { min: 2, max: 20 },
    });
    objection_1.Model.knex(knexInstance);
    return knexInstance;
}
function getDB() {
    return knexInstance;
}
// Base model (extends Objection Model)
class BaseModel extends objection_1.Model {
    constructor() {
        super(...arguments);
        this.id = '';
        this.createdAt = new Date();
        this.updatedAt = new Date();
    }
    static get tableName() {
        return '';
    }
    static get idColumn() {
        return 'id';
    }
}
exports.BaseModel = BaseModel;
// Migration setup
async function runMigrations() {
    if (!knexInstance)
        throw new Error('Database not initialized');
    try {
        const [batch, migrations] = await knexInstance.migrate.latest();
        console.log(`Ran ${migrations.length} migrations`);
    }
    catch (error) {
        console.error('Migration error:', error);
        throw error;
    }
}
exports.default = { initializeDatabase, getDB, runMigrations };
//# sourceMappingURL=index.js.map
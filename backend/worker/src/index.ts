/**
 * Worker Service
 * Consumes async jobs from the shared Redis queue.
 * Separate from the main Express server for scalability.
 */

import 'dotenv/config';
import Redis from 'redis';
// Relative imports (not tsconfig aliases) so the compiled output runs under plain node
import { Queue, JOB_QUEUE_NAME } from '../../core/src/shared/events/queue';
import { registerJobHandlers } from '../../core/src/shared/events/job-handlers';
import { initializeDatabase, getDB } from '../../core/src/shared/database';

const redisUrl = process.env.REDIS_URL || 'redis://localhost:6379';
const databaseUrl = process.env.DATABASE_URL || 'postgresql://erp_user:password@localhost:5432/erp_db';

async function startWorker() {
  try {
    console.log('🚀 Starting Worker Service...\n');

    // Initialize database
    await initializeDatabase(databaseUrl);
    console.log('✓ Database connected');

    // Initialize Redis
    const redisClient = Redis.createClient({ url: redisUrl }) as any;
    await redisClient.connect();
    console.log('✓ Redis connected');

    // Same queue the API enqueues to
    const queue = new Queue(redisClient, JOB_QUEUE_NAME);
    registerJobHandlers(queue, getDB());
    console.log(`✓ Handlers registered on queue "${JOB_QUEUE_NAME}"`);

    console.log('\n✅ Worker ready. Listening for jobs...\n');
    await queue.process();
  } catch (error) {
    console.error('❌ Worker error:', error);
    process.exit(1);
  }
}

startWorker();

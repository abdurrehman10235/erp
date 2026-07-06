/**
 * Worker Service
 * Processes async jobs from Redis queue
 * Separate from main Express server for scalability
 */

import Redis from 'redis';
import { Queue } from '@core/shared/events/queue';
import { initializeDatabase } from '@core/shared/database';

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

    // Initialize queue
    const queue = new Queue(redisClient, 'worker-queue');
    console.log('✓ Queue initialized');

    // Register job handlers
    queue.registerHandler('send-email', async (data: any) => {
      console.log(`📧 [JOB] Sending email:`, data);
      // TODO: Send email using nodemailer
      await new Promise((resolve) => setTimeout(resolve, 1000));
    });

    queue.registerHandler('generate-report', async (data: any) => {
      console.log(`📊 [JOB] Generating report:`, data);
      // TODO: Generate PDF report
      await new Promise((resolve) => setTimeout(resolve, 2000));
    });

    queue.registerHandler('sync-third-party', async (data: any) => {
      console.log(`🔄 [JOB] Syncing with third-party:`, data);
      // TODO: Sync data with external systems
      await new Promise((resolve) => setTimeout(resolve, 1500));
    });

    // Start processing
    console.log('\n✅ Worker ready. Listening for jobs...\n');
    await queue.process();
  } catch (error) {
    console.error('❌ Worker error:', error);
    process.exit(1);
  }
}

startWorker();

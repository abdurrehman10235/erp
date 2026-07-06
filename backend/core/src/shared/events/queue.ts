/**
 * Redis Queue for Async Jobs
 * Simple, no Kafka needed
 */

import { createClient, RedisClientType } from 'redis';

/** Single queue shared by the API (producer) and the worker (consumer). */
export const JOB_QUEUE_NAME = 'erp-jobs';

export interface Job {
  id: string;
  type: string;
  data: any;
  retries: number;
  maxRetries: number;
  createdAt: Date;
  processedAt?: Date;
}

export class Queue {
  private client: RedisClientType;
  private queueName: string;
  private handlers: Map<string, (data: any) => Promise<void>> = new Map();

  constructor(client: RedisClientType, queueName: string) {
    this.client = client;
    this.queueName = queueName;
  }

  /**
   * Add a job to the queue
   */
  async enqueue(type: string, data: any, maxRetries: number = 3): Promise<string> {
    const jobId = `${this.queueName}:${Date.now()}:${Math.random()}`;
    const job: Job = {
      id: jobId,
      type,
      data,
      retries: 0,
      maxRetries,
      createdAt: new Date(),
    };

    await this.client.lPush(`${this.queueName}:pending`, JSON.stringify(job));
    return jobId;
  }

  /**
   * Register job handler
   */
  registerHandler(jobType: string, handler: (data: any) => Promise<void>): void {
    this.handlers.set(jobType, handler);
  }

  /**
   * Process jobs (call this in worker service)
   */
  async process(): Promise<void> {
    while (true) {
      const jobJson = await this.client.rPop(`${this.queueName}:pending`);
      if (!jobJson) {
        await new Promise((resolve) => setTimeout(resolve, 1000)); // Wait 1s for next job
        continue;
      }

      const job: Job = JSON.parse(jobJson);
      const handler = this.handlers.get(job.type);

      if (!handler) {
        console.warn(`No handler for job type: ${job.type}`);
        continue;
      }

      try {
        await handler(job.data);
        job.processedAt = new Date();
      } catch (error) {
        console.error(`Error processing job ${job.id}:`, error);
        job.retries++;

        if (job.retries < job.maxRetries) {
          await this.client.lPush(`${this.queueName}:pending`, JSON.stringify(job));
        } else {
          await this.client.lPush(`${this.queueName}:dead`, JSON.stringify(job));
        }
      }
    }
  }
}

export default Queue;

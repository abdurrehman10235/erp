"use strict";
/**
 * Redis Queue for Async Jobs
 * Simple, no Kafka needed
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.Queue = void 0;
class Queue {
    constructor(client, queueName) {
        this.handlers = new Map();
        this.client = client;
        this.queueName = queueName;
    }
    /**
     * Add a job to the queue
     */
    async enqueue(type, data, maxRetries = 3) {
        const jobId = `${this.queueName}:${Date.now()}:${Math.random()}`;
        const job = {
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
    registerHandler(jobType, handler) {
        this.handlers.set(jobType, handler);
    }
    /**
     * Process jobs (call this in worker service)
     */
    async process() {
        while (true) {
            const jobJson = await this.client.rPop(`${this.queueName}:pending`);
            if (!jobJson) {
                await new Promise((resolve) => setTimeout(resolve, 1000)); // Wait 1s for next job
                continue;
            }
            const job = JSON.parse(jobJson);
            const handler = this.handlers.get(job.type);
            if (!handler) {
                console.warn(`No handler for job type: ${job.type}`);
                continue;
            }
            try {
                await handler(job.data);
                job.processedAt = new Date();
            }
            catch (error) {
                console.error(`Error processing job ${job.id}:`, error);
                job.retries++;
                if (job.retries < job.maxRetries) {
                    await this.client.lPush(`${this.queueName}:pending`, JSON.stringify(job));
                }
                else {
                    await this.client.lPush(`${this.queueName}:dead`, JSON.stringify(job));
                }
            }
        }
    }
}
exports.Queue = Queue;
exports.default = Queue;
//# sourceMappingURL=queue.js.map
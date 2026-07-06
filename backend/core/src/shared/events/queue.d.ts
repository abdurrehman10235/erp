/**
 * Redis Queue for Async Jobs
 * Simple, no Kafka needed
 */
import { RedisClientType } from 'redis';
export interface Job {
    id: string;
    type: string;
    data: any;
    retries: number;
    maxRetries: number;
    createdAt: Date;
    processedAt?: Date;
}
export declare class Queue {
    private client;
    private queueName;
    private handlers;
    constructor(client: RedisClientType, queueName: string);
    /**
     * Add a job to the queue
     */
    enqueue(type: string, data: any, maxRetries?: number): Promise<string>;
    /**
     * Register job handler
     */
    registerHandler(jobType: string, handler: (data: any) => Promise<void>): void;
    /**
     * Process jobs (call this in worker service)
     */
    process(): Promise<void>;
}
export default Queue;
//# sourceMappingURL=queue.d.ts.map
/**
 * Simple Event Bus using Redis Pub/Sub
 * No Kafka needed for MVP
 */

import { createClient, RedisClientType } from 'redis';
import { DomainEvent } from '../types';
import { v4 as uuid } from 'uuid';

type EventHandler = (event: DomainEvent) => Promise<void>;

export class EventBus {
  private client: RedisClientType;
  private handlers: Map<string, EventHandler[]> = new Map();

  constructor(client: RedisClientType) {
    this.client = client;
  }

  /**
   * Publish an event
   */
  async emit(eventType: string, payload: any, tenantId: string, userId?: string): Promise<void> {
    const event: DomainEvent = {
      eventId: uuid() as any,
      eventType,
      aggregateId: payload.id || uuid() as any,
      aggregateType: payload.type || 'unknown',
      tenantId,
      payload,
      timestamp: new Date(),
      version: 1,
      userId: userId as any,
      correlationId: uuid() as any,
    };

    // Publish to Redis channel
    await this.client.publish(eventType, JSON.stringify(event));

    // Call local subscribers immediately (for synchronous handling)
    const handlers = this.handlers.get(eventType) || [];
    for (const handler of handlers) {
      try {
        await handler(event);
      } catch (error) {
        console.error(`Error handling event ${eventType}:`, error);
      }
    }
  }

  /**
   * Subscribe to events
   */
  subscribe(eventType: string, handler: EventHandler): void {
    if (!this.handlers.has(eventType)) {
      this.handlers.set(eventType, []);
    }
    this.handlers.get(eventType)!.push(handler);
  }

  /**
   * Unsubscribe from events
   */
  unsubscribe(eventType: string, handler: EventHandler): void {
    const handlers = this.handlers.get(eventType);
    if (handlers) {
      const index = handlers.indexOf(handler);
      if (index > -1) {
        handlers.splice(index, 1);
      }
    }
  }
}

export default EventBus;

import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { RedisClientType } from 'redis';
import { RedisService } from '../redis/redis.service';

export type ChatEvent =
  | {
      type: 'message:new';
      eventId: string;
      roomId: string;
      payload: {
        id: string;
        username: string;
        content: string;
        createdAt: string;
      };
    }
  | {
      type: 'room:deleted';
      eventId: string;
      roomId: string;
      payload: { roomId: string };
    };

const CHAT_EVENTS_CHANNEL = 'chat:events';

@Injectable()
export class ChatPubSubService implements OnModuleInit, OnModuleDestroy {
  private readonly listeners = new Set<(event: ChatEvent) => void>();
  private subscriber: RedisClientType | null = null;

  constructor(private readonly redis: RedisService) {}

  async onModuleInit() {
    this.subscriber = await this.redis.duplicate();
    await this.subscriber.subscribe(CHAT_EVENTS_CHANNEL, (message) => {
      const event = this.parseEvent(message);
      if (!event) return;
      for (const listener of this.listeners) {
        listener(event);
      }
    });
  }

  async onModuleDestroy() {
    if (this.subscriber?.isOpen) {
      await this.subscriber.unsubscribe(CHAT_EVENTS_CHANNEL);
      await this.subscriber.quit();
    }
  }

  async publish(event: ChatEvent): Promise<void> {
    await this.redis
      .getClient()
      .publish(CHAT_EVENTS_CHANNEL, JSON.stringify(event));
  }

  subscribe(listener: (event: ChatEvent) => void): void {
    this.listeners.add(listener);
  }

  private parseEvent(message: string): ChatEvent | null {
    try {
      return JSON.parse(message) as ChatEvent;
    } catch {
      return null;
    }
  }
}

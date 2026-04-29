import { Injectable } from '@nestjs/common';
import { EventEmitter } from 'events';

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

@Injectable()
export class ChatPubSubService {
  private readonly emitter = new EventEmitter();

  publish(event: ChatEvent): void {
    this.emitter.emit('chat:event', event);
  }

  subscribe(listener: (event: ChatEvent) => void): void {
    this.emitter.on('chat:event', listener);
  }
}

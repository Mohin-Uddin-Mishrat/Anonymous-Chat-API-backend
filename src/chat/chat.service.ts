import { HttpStatus, Injectable } from '@nestjs/common';
import { AuthUser } from '../auth/auth.types';
import { ApiError } from '../common/api-error';
import { createId } from '../common/id';
import { MessageRow } from '../database/schema';
import { ChatPubSubService } from './chat-pubsub.service';
import { ChatRepository } from './chat.repository';
import { PresenceService } from './presence.service';

@Injectable()
export class ChatService {
  constructor(
    private readonly chatRepository: ChatRepository,
    private readonly presence: PresenceService,
    private readonly pubsub: ChatPubSubService,
  ) {}

  async listRooms() {
    const rooms = await this.chatRepository.listRooms();
    const activeCounts = await Promise.all(
      rooms.map((room) => this.presence.activeCount(room.id)),
    );
    return {
      rooms: rooms.map((room, index) => ({
        id: room.id,
        name: room.name,
        createdBy: room.createdBy,
        activeUsers: activeCounts[index],
        createdAt: room.createdAt.toISOString(),
      })),
    };
  }

  async createRoom(name: string, user: AuthUser) {
    const existing = await this.chatRepository.findRoomByName(name);
    if (existing) {
      throw new ApiError(
        'ROOM_NAME_TAKEN',
        'A room with this name already exists',
        HttpStatus.CONFLICT,
      );
    }

    const room = await this.chatRepository.createRoom({
      id: createId('room'),
      name,
      createdByUserId: user.id,
    });

    return {
      id: room.id,
      name: room.name,
      createdBy: user.username,
      createdAt: room.createdAt.toISOString(),
    };
  }

  async getRoom(id: string) {
    const room = await this.getExistingRoom(id);
    return {
      id: room.id,
      name: room.name,
      createdBy: room.createdBy,
      activeUsers: await this.presence.activeCount(room.id),
      createdAt: room.createdAt.toISOString(),
    };
  }

  async deleteRoom(id: string, user: AuthUser) {
    const room = await this.getExistingRoom(id);
    if (room.createdByUserId !== user.id) {
      throw new ApiError(
        'FORBIDDEN',
        'Only the room creator can delete this room',
        HttpStatus.FORBIDDEN,
      );
    }

    await this.pubsub.publish({
      type: 'room:deleted',
      eventId: `room-deleted:${id}:${Date.now()}`,
      roomId: id,
      payload: { roomId: id },
    });
    await this.chatRepository.deleteRoom(id);
    await this.presence.clearRoom(id);
    return { deleted: true };
  }

  async listMessages(roomId: string, limit: number, before?: string) {
    await this.getExistingRoom(roomId);

    const cursorMessage = before
      ? await this.chatRepository.findMessageById(before)
      : null;
    const rows = await this.chatRepository.listMessages(
      roomId,
      limit + 1,
      cursorMessage?.createdAt,
    );
    const hasMore = rows.length > limit;
    const page = hasMore ? rows.slice(0, limit) : rows;

    return {
      messages: page.map((message) => ({
        id: message.id,
        roomId: message.roomId,
        username: message.username,
        content: message.content,
        createdAt: message.createdAt.toISOString(),
      })),
      hasMore,
      nextCursor: hasMore ? page[page.length - 1]?.id : null,
    };
  }

  async createMessage(roomId: string, content: string, user: AuthUser) {
    await this.getExistingRoom(roomId);

    if (content.length === 0) {
      throw new ApiError(
        'MESSAGE_EMPTY',
        'Message content must not be empty',
        HttpStatus.UNPROCESSABLE_ENTITY,
      );
    }
    if (content.length > 1000) {
      throw new ApiError(
        'MESSAGE_TOO_LONG',
        'Message content must not exceed 1000 characters',
        HttpStatus.UNPROCESSABLE_ENTITY,
      );
    }

    const message = await this.chatRepository.createMessage({
      id: createId('msg'),
      roomId,
      userId: user.id,
      content,
    });

    const payload = this.toMessageDto(message, user.username);
    await this.pubsub.publish({
      type: 'message:new',
      eventId: `message:${message.id}`,
      roomId,
      payload: {
        id: payload.id,
        username: payload.username,
        content: payload.content,
        createdAt: payload.createdAt,
      },
    });
    return payload;
  }

  async roomExists(roomId: string): Promise<boolean> {
    return (await this.chatRepository.findRoomById(roomId)) !== null;
  }

  private async getExistingRoom(id: string) {
    const room = await this.chatRepository.findRoomById(id);
    if (!room) {
      throw new ApiError(
        'ROOM_NOT_FOUND',
        `Room with id ${id} does not exist`,
        HttpStatus.NOT_FOUND,
      );
    }
    return room;
  }

  private toMessageDto(message: MessageRow, username: string) {
    return {
      id: message.id,
      roomId: message.roomId,
      username,
      content: message.content,
      createdAt: message.createdAt.toISOString(),
    };
  }
}

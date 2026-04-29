import { Injectable } from '@nestjs/common';
import { and, desc, eq, lt } from 'drizzle-orm';
import { DatabaseService } from '../database/database.service';
import { messages, rooms, users } from '../database/schema';

@Injectable()
export class ChatRepository {
  constructor(private readonly database: DatabaseService) {}

  async listRooms() {
    return this.database.db
      .select({
        id: rooms.id,
        name: rooms.name,
        createdBy: users.username,
        createdAt: rooms.createdAt,
      })
      .from(rooms)
      .innerJoin(users, eq(rooms.createdByUserId, users.id))
      .orderBy(desc(rooms.createdAt));
  }

  async findRoomById(id: string) {
    const [room] = await this.database.db
      .select({
        id: rooms.id,
        name: rooms.name,
        createdByUserId: rooms.createdByUserId,
        createdBy: users.username,
        createdAt: rooms.createdAt,
      })
      .from(rooms)
      .innerJoin(users, eq(rooms.createdByUserId, users.id))
      .where(eq(rooms.id, id))
      .limit(1);
    return room ?? null;
  }

  async findRoomByName(name: string) {
    const [room] = await this.database.db
      .select()
      .from(rooms)
      .where(eq(rooms.name, name))
      .limit(1);
    return room ?? null;
  }

  async createRoom(input: {
    id: string;
    name: string;
    createdByUserId: string;
  }) {
    const [room] = await this.database.db
      .insert(rooms)
      .values(input)
      .returning();
    return room;
  }

  async deleteRoom(id: string) {
    await this.database.db.delete(rooms).where(eq(rooms.id, id));
  }

  async createMessage(input: {
    id: string;
    roomId: string;
    userId: string;
    content: string;
  }) {
    const [message] = await this.database.db
      .insert(messages)
      .values(input)
      .returning();
    return message;
  }

  async findMessageById(id: string) {
    const [message] = await this.database.db
      .select()
      .from(messages)
      .where(eq(messages.id, id))
      .limit(1);
    return message ?? null;
  }

  async listMessages(roomId: string, limit: number, before?: Date) {
    const conditions = before
      ? and(eq(messages.roomId, roomId), lt(messages.createdAt, before))
      : eq(messages.roomId, roomId);

    return this.database.db
      .select({
        id: messages.id,
        roomId: messages.roomId,
        username: users.username,
        content: messages.content,
        createdAt: messages.createdAt,
      })
      .from(messages)
      .innerJoin(users, eq(messages.userId, users.id))
      .where(conditions)
      .orderBy(desc(messages.createdAt))
      .limit(limit);
  }
}

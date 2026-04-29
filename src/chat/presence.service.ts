import { Injectable } from '@nestjs/common';
import { RedisService } from '../redis/redis.service';

interface SocketState {
  roomId: string;
  username: string;
  userId: string;
}

@Injectable()
export class PresenceService {
  constructor(private readonly redis: RedisService) {}

  async addSocket(socketId: string, state: SocketState): Promise<string[]> {
    const client = this.redis.getClient();
    await client
      .multi()
      .set(this.socketKey(socketId), JSON.stringify(state))
      .sAdd(this.roomUsersKey(state.roomId), state.username)
      .sAdd(this.userSocketsKey(state.roomId, state.username), socketId)
      .exec();
    return this.activeUsers(state.roomId);
  }

  async removeSocket(socketId: string): Promise<{
    state: SocketState | null;
    activeUsers: string[];
    removedUser: boolean;
  }> {
    const client = this.redis.getClient();
    const rawState = await client.get(this.socketKey(socketId));
    const state = this.parseSocketState(rawState);
    if (!state) {
      return { state: null, activeUsers: [], removedUser: false };
    }

    const socketsKey = this.userSocketsKey(state.roomId, state.username);
    await client
      .multi()
      .del(this.socketKey(socketId))
      .sRem(socketsKey, socketId)
      .exec();
    const socketCount = await client.sCard(socketsKey);
    const removedUser = socketCount === 0;
    if (removedUser) {
      await client
        .multi()
        .del(socketsKey)
        .sRem(this.roomUsersKey(state.roomId), state.username)
        .exec();
    }

    return {
      state,
      activeUsers: await this.activeUsers(state.roomId),
      removedUser,
    };
  }

  async activeUsers(roomId: string): Promise<string[]> {
    const users = await this.redis
      .getClient()
      .sMembers(this.roomUsersKey(roomId));
    return users.sort((a, b) => a.localeCompare(b));
  }

  async activeCount(roomId: string): Promise<number> {
    return this.redis.getClient().sCard(this.roomUsersKey(roomId));
  }

  async clearRoom(roomId: string): Promise<void> {
    const client = this.redis.getClient();
    const usersKey = this.roomUsersKey(roomId);
    const usernames = await client.sMembers(usersKey);
    const multi = client.multi();

    for (const username of usernames) {
      const socketsKey = this.userSocketsKey(roomId, username);
      const socketIds = await client.sMembers(socketsKey);
      for (const socketId of socketIds) {
        multi.del(this.socketKey(socketId));
      }
      multi.del(socketsKey);
    }
    multi.del(usersKey);
    await multi.exec();
  }

  private parseSocketState(value: string | null): SocketState | null {
    if (!value) return null;
    try {
      return JSON.parse(value) as SocketState;
    } catch {
      return null;
    }
  }

  private socketKey(socketId: string): string {
    return `socket:${socketId}`;
  }

  private roomUsersKey(roomId: string): string {
    return `room:${roomId}:users`;
  }

  private userSocketsKey(roomId: string, username: string): string {
    return `room:${roomId}:user:${username}:sockets`;
  }
}

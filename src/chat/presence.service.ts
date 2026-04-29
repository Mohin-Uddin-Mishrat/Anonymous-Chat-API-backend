import { Injectable } from '@nestjs/common';

interface SocketState {
  roomId: string;
  username: string;
  userId: string;
}

@Injectable()
export class PresenceService {
  private readonly sockets = new Map<string, SocketState>();
  private readonly roomUsers = new Map<string, Map<string, Set<string>>>();

  addSocket(socketId: string, state: SocketState): string[] {
    this.sockets.set(socketId, state);
    const room = this.getRoom(state.roomId);
    const userSockets = room.get(state.username) ?? new Set<string>();
    userSockets.add(socketId);
    room.set(state.username, userSockets);
    return this.activeUsers(state.roomId);
  }

  removeSocket(socketId: string): {
    state: SocketState | null;
    activeUsers: string[];
    removedUser: boolean;
  } {
    const state = this.sockets.get(socketId);
    if (!state) {
      return { state: null, activeUsers: [], removedUser: false };
    }

    this.sockets.delete(socketId);
    const room = this.roomUsers.get(state.roomId);
    const userSockets = room?.get(state.username);
    userSockets?.delete(socketId);

    const removedUser = (userSockets?.size ?? 0) === 0;
    if (removedUser) {
      room?.delete(state.username);
    }
    if (room?.size === 0) {
      this.roomUsers.delete(state.roomId);
    }

    return {
      state,
      activeUsers: this.activeUsers(state.roomId),
      removedUser,
    };
  }

  activeUsers(roomId: string): string[] {
    return [...(this.roomUsers.get(roomId)?.keys() ?? [])].sort((a, b) =>
      a.localeCompare(b),
    );
  }

  activeCount(roomId: string): number {
    return this.roomUsers.get(roomId)?.size ?? 0;
  }

  clearRoom(roomId: string): void {
    const room = this.roomUsers.get(roomId);
    for (const socketIds of room?.values() ?? []) {
      for (const socketId of socketIds) {
        this.sockets.delete(socketId);
      }
    }
    this.roomUsers.delete(roomId);
  }

  private getRoom(roomId: string): Map<string, Set<string>> {
    const room = this.roomUsers.get(roomId) ?? new Map<string, Set<string>>();
    this.roomUsers.set(roomId, room);
    return room;
  }
}

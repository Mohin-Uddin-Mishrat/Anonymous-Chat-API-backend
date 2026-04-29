import {
  ConnectedSocket,
  OnGatewayConnection,
  OnGatewayDisconnect,
  OnGatewayInit,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { AuthRepository } from '../auth/auth.repository';
import { SessionService } from '../auth/session.service';
import { ChatPubSubService } from './chat-pubsub.service';
import { ChatService } from './chat.service';
import { PresenceService } from './presence.service';

@WebSocketGateway({ namespace: '/chat', cors: { origin: '*' } })
export class ChatGateway
  implements OnGatewayInit, OnGatewayConnection, OnGatewayDisconnect
{
  @WebSocketServer()
  private server!: Server;

  constructor(
    private readonly sessions: SessionService,
    private readonly authRepository: AuthRepository,
    private readonly chatService: ChatService,
    private readonly presence: PresenceService,
    private readonly pubsub: ChatPubSubService,
  ) {}

  afterInit() {
    this.pubsub.subscribe((event) => {
      this.server.local.to(event.roomId).emit(event.type, event.payload);
    });
  }

  async handleConnection(client: Socket) {
    const token = this.readQuery(client, 'token');
    const roomId = this.readQuery(client, 'roomId');

    if (!token || !roomId) {
      this.reject(client, 401, 'Missing or expired session token');
      return;
    }

    const session = await this.sessions.get(token);
    if (!session) {
      this.reject(client, 401, 'Missing or expired session token');
      return;
    }

    const [user, roomExists] = await Promise.all([
      this.authRepository.findById(session.userId),
      this.chatService.roomExists(roomId),
    ]);

    if (!user) {
      this.reject(client, 401, 'Missing or expired session token');
      return;
    }

    if (!roomExists) {
      this.reject(client, 404, `Room with id ${roomId} does not exist`);
      return;
    }

    await client.join(roomId);
    const activeUsers = await this.presence.addSocket(client.id, {
      roomId,
      userId: user.id,
      username: user.username,
    });

    client.emit('room:joined', { activeUsers });
    client.to(roomId).emit('room:user_joined', {
      username: user.username,
      activeUsers,
    });
  }

  handleDisconnect(client: Socket) {
    void this.leave(client, false);
  }

  @SubscribeMessage('room:leave')
  handleLeave(@ConnectedSocket() client: Socket) {
    void this.leave(client, true);
  }

  private async leave(client: Socket, disconnect: boolean) {
    const result = await this.presence.removeSocket(client.id);
    if (result.state?.roomId && result.removedUser) {
      client.to(result.state.roomId).emit('room:user_left', {
        username: result.state.username,
        activeUsers: result.activeUsers,
      });
    }
    if (result.state?.roomId) {
      void client.leave(result.state.roomId);
    }
    if (disconnect) {
      client.disconnect(true);
    }
  }

  private readQuery(client: Socket, key: string): string | null {
    const value = client.handshake.query[key];
    if (Array.isArray(value)) return value[0] ?? null;
    return typeof value === 'string' ? value : null;
  }

  private reject(client: Socket, code: 401 | 404, message: string) {
    client.emit('error', { code, message });
    client.disconnect(true);
  }
}

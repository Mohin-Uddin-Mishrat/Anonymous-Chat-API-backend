import { INestApplicationContext } from '@nestjs/common';
import { IoAdapter } from '@nestjs/platform-socket.io';
import { createAdapter } from '@socket.io/redis-adapter';
import { Namespace, Server, ServerOptions } from 'socket.io';
import { Adapter } from 'socket.io-adapter';
import { RedisService } from './redis.service';

type SocketAdapterConstructor = typeof Adapter | ((nsp: Namespace) => Adapter);

export class RedisIoAdapter extends IoAdapter {
  private adapterConstructor: SocketAdapterConstructor | null = null;

  constructor(
    app: INestApplicationContext,
    private readonly redis: RedisService,
  ) {
    super(app);
  }

  async connectToRedis() {
    const pubClient = await this.redis.duplicate();
    const subClient = await this.redis.duplicate();
    this.adapterConstructor = createAdapter(pubClient, subClient);
  }

  createIOServer(port: number, options?: ServerOptions): Server {
    const server = super.createIOServer(port, options) as Server;
    if (this.adapterConstructor) {
      server.adapter(this.adapterConstructor);
    }
    return server;
  }
}

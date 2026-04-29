import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createClient, RedisClientType } from 'redis';

@Injectable()
export class RedisService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(RedisService.name);
  private readonly client: RedisClientType;
  private connecting?: Promise<void>;

  constructor(private readonly config: ConfigService) {
    const url =
      this.config.get<string>('REDIS_URL') ?? 'redis://localhost:6379';
    this.client = createClient({ url });
    this.client.on('error', (error) => {
      this.logger.error(`Redis error: ${this.errorMessage(error)}`);
    });
  }

  async onModuleInit() {
    await this.connect();
  }

  async onModuleDestroy() {
    if (this.client.isOpen) {
      await this.client.quit();
    }
  }

  async connect() {
    if (this.client.isOpen) return;
    this.connecting ??= this.client.connect().then(() => undefined);
    await this.connecting;
  }

  getClient(): RedisClientType {
    return this.client;
  }

  async duplicate(): Promise<RedisClientType> {
    await this.connect();
    const duplicate = this.client.duplicate();
    duplicate.on('error', (error) => {
      this.logger.error(`Redis duplicate error: ${this.errorMessage(error)}`);
    });
    await duplicate.connect();
    return duplicate;
  }

  private errorMessage(error: unknown): string {
    return error instanceof Error ? error.message : String(error);
  }
}

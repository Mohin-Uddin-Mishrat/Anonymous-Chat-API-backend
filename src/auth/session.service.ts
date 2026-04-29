import { Injectable } from '@nestjs/common';
import { randomBytes } from 'crypto';
import { RedisService } from '../redis/redis.service';
import { SessionPayload } from './auth.types';

const SESSION_TTL_SECONDS = 60 * 60 * 24;

@Injectable()
export class SessionService {
  constructor(private readonly redis: RedisService) {}

  async create(payload: SessionPayload): Promise<string> {
    const token = randomBytes(32).toString('base64url');
    await this.redis.getClient().set(this.key(token), JSON.stringify(payload), {
      EX: SESSION_TTL_SECONDS,
    });
    return token;
  }

  async get(token: string): Promise<SessionPayload | null> {
    const value = await this.redis.getClient().get(this.key(token));
    if (!value) return null;
    try {
      return JSON.parse(value) as SessionPayload;
    } catch {
      await this.redis.getClient().del(this.key(token));
      return null;
    }
  }

  private key(token: string): string {
    return `session:${token}`;
  }
}

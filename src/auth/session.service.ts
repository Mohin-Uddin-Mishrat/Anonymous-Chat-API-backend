import { Injectable } from '@nestjs/common';
import { randomBytes } from 'crypto';
import { SessionPayload } from './auth.types';

const SESSION_TTL_SECONDS = 60 * 60 * 24;
const SESSION_TTL_MS = SESSION_TTL_SECONDS * 1000;

interface SessionRecord {
  payload: SessionPayload;
  expiresAt: number;
}

@Injectable()
export class SessionService {
  private readonly sessions = new Map<string, SessionRecord>();

  create(payload: SessionPayload): string {
    const token = randomBytes(32).toString('base64url');
    this.sessions.set(token, {
      payload,
      expiresAt: Date.now() + SESSION_TTL_MS,
    });
    return token;
  }

  get(token: string): SessionPayload | null {
    const record = this.sessions.get(token);
    if (!record) return null;
    if (record.expiresAt <= Date.now()) {
      this.sessions.delete(token);
      return null;
    }
    return record.payload;
  }
}

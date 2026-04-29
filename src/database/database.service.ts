import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { drizzle, NodePgDatabase } from 'drizzle-orm/node-postgres';
import { sql } from 'drizzle-orm';
import { Pool } from 'pg';
import * as schema from './schema';

@Injectable()
export class DatabaseService implements OnModuleInit, OnModuleDestroy {
  private readonly pool: Pool;
  readonly db: NodePgDatabase<typeof schema>;

  constructor(private readonly config: ConfigService) {
    const connectionString = this.config.get<string>('DATABASE_URL');
    this.pool = new Pool(
      connectionString
        ? { connectionString }
        : {
            host: this.config.get<string>('POSTGRES_HOST', 'localhost'),
            port: this.config.get<number>('POSTGRES_PORT', 5432),
            user: this.config.get<string>('POSTGRES_USER', 'postgres'),
            password: this.config.get<string>('POSTGRES_PASSWORD', 'postgres'),
            database: this.config.get<string>('POSTGRES_DB', 'chat'),
          },
    );
    this.db = drizzle(this.pool, { schema });
  }

  async onModuleInit() {
    if (this.config.get<string>('AUTO_MIGRATE', 'true') === 'true') {
      await this.ensureSchema();
    }
  }

  async onModuleDestroy() {
    await this.pool.end();
  }

  private async ensureSchema() {
    await this.db.execute(sql`
      CREATE TABLE IF NOT EXISTS users (
        id text PRIMARY KEY,
        username text NOT NULL UNIQUE,
        created_at timestamptz NOT NULL DEFAULT now()
      );
    `);
    await this.db.execute(sql`
      CREATE TABLE IF NOT EXISTS rooms (
        id text PRIMARY KEY,
        name text NOT NULL UNIQUE,
        created_by_user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        created_at timestamptz NOT NULL DEFAULT now()
      );
    `);
    await this.db.execute(sql`
      CREATE TABLE IF NOT EXISTS messages (
        id text PRIMARY KEY,
        room_id text NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
        user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        content text NOT NULL,
        created_at timestamptz NOT NULL DEFAULT now()
      );
    `);
    await this.db.execute(sql`
      CREATE INDEX IF NOT EXISTS messages_room_created_at_idx
      ON messages(room_id, created_at);
    `);
  }
}

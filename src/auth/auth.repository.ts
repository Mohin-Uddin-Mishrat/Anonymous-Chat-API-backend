import { Injectable } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import { DatabaseService } from '../database/database.service';
import { users, UserRow } from '../database/schema';

@Injectable()
export class AuthRepository {
  constructor(private readonly database: DatabaseService) {}

  async findByUsername(username: string): Promise<UserRow | null> {
    const [user] = await this.database.db
      .select()
      .from(users)
      .where(eq(users.username, username))
      .limit(1);
    return user ?? null;
  }

  async findById(id: string): Promise<UserRow | null> {
    const [user] = await this.database.db
      .select()
      .from(users)
      .where(eq(users.id, id))
      .limit(1);
    return user ?? null;
  }

  async create(user: typeof users.$inferInsert): Promise<UserRow> {
    const [created] = await this.database.db
      .insert(users)
      .values(user)
      .returning();
    return created;
  }
}

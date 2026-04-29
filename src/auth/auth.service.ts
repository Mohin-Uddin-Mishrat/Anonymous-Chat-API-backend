import { Injectable } from '@nestjs/common';
import { createId } from '../common/id';
import { UserRow } from '../database/schema';
import { AuthRepository } from './auth.repository';
import { SessionService } from './session.service';

@Injectable()
export class AuthService {
  constructor(
    private readonly authRepository: AuthRepository,
    private readonly sessions: SessionService,
  ) {}

  async login(username: string) {
    const user =
      (await this.authRepository.findByUsername(username)) ??
      (await this.authRepository.create({ id: createId('usr'), username }));

    const sessionToken = await this.sessions.create({
      userId: user.id,
      username: user.username,
    });

    return {
      sessionToken,
      user: this.toUserDto(user),
    };
  }

  toUserDto(user: UserRow) {
    return {
      id: user.id,
      username: user.username,
      createdAt: user.createdAt.toISOString(),
    };
  }
}

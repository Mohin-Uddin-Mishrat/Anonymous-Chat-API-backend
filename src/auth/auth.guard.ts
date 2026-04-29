import {
  CanActivate,
  ExecutionContext,
  HttpStatus,
  Injectable,
} from '@nestjs/common';
import { ApiError } from '../common/api-error';
import { AuthRepository } from './auth.repository';
import { AuthUser } from './auth.types';
import { SessionService } from './session.service';

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly sessions: SessionService,
    private readonly authRepository: AuthRepository,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context
      .switchToHttp()
      .getRequest<{ headers: Record<string, string>; user?: AuthUser }>();
    const authorization = request.headers.authorization;
    const token = authorization?.startsWith('Bearer ')
      ? authorization.slice('Bearer '.length)
      : null;

    if (!token) {
      throw new ApiError(
        'UNAUTHORIZED',
        'Missing or expired session token',
        HttpStatus.UNAUTHORIZED,
      );
    }

    const session = await this.sessions.get(token);
    if (!session) {
      throw new ApiError(
        'UNAUTHORIZED',
        'Missing or expired session token',
        HttpStatus.UNAUTHORIZED,
      );
    }

    const user = await this.authRepository.findById(session.userId);
    if (!user) {
      throw new ApiError(
        'UNAUTHORIZED',
        'Missing or expired session token',
        HttpStatus.UNAUTHORIZED,
      );
    }

    request.user = user;
    return true;
  }
}

import { Module } from '@nestjs/common';
import { RedisModule } from '../redis/redis.module';
import { AuthController } from './auth.controller';
import { AuthGuard } from './auth.guard';
import { AuthRepository } from './auth.repository';
import { AuthService } from './auth.service';
import { SessionService } from './session.service';

@Module({
  imports: [RedisModule],
  controllers: [AuthController],
  providers: [AuthGuard, AuthRepository, AuthService, SessionService],
  exports: [AuthGuard, AuthRepository, SessionService],
})
export class AuthModule {}

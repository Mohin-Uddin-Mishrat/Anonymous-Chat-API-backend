import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { RedisModule } from '../redis/redis.module';
import { ChatController } from './chat.controller';
import { ChatGateway } from './chat.gateway';
import { ChatPubSubService } from './chat-pubsub.service';
import { ChatRepository } from './chat.repository';
import { ChatService } from './chat.service';
import { PresenceService } from './presence.service';

@Module({
  imports: [AuthModule, RedisModule],
  controllers: [ChatController],
  providers: [
    ChatGateway,
    ChatPubSubService,
    ChatRepository,
    ChatService,
    PresenceService,
  ],
  exports: [ChatService],
})
export class ChatModule {}

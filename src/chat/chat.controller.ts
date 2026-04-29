import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiTags,
} from '@nestjs/swagger';
import { AuthGuard } from '../auth/auth.guard';
import type { AuthUser } from '../auth/auth.types';
import { CurrentUser } from '../common/current-user.decorator';
import { ChatService } from './chat.service';
import { CreateMessageDto } from './dto/create-message.dto';
import { CreateRoomDto } from './dto/create-room.dto';
import { MessageQueryDto } from './dto/message-query.dto';

@ApiTags('rooms')
@ApiBearerAuth()
@UseGuards(AuthGuard)
@Controller('rooms')
export class ChatController {
  constructor(private readonly chatService: ChatService) {}

  @Get()
  @ApiOkResponse({ description: 'List all rooms.' })
  async listRooms() {
    return this.chatService.listRooms();
  }

  @Post()
  @ApiCreatedResponse({ description: 'Create a new room.' })
  async createRoom(@Body() dto: CreateRoomDto, @CurrentUser() user: AuthUser) {
    return this.chatService.createRoom(dto.name, user);
  }

  @Get(':id')
  @ApiOkResponse({ description: 'Get room details.' })
  async getRoom(@Param('id') id: string) {
    return this.chatService.getRoom(id);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ description: 'Delete a room and its messages.' })
  async deleteRoom(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.chatService.deleteRoom(id, user);
  }

  @Get(':id/messages')
  @ApiOkResponse({ description: 'Paginated message history.' })
  async listMessages(@Param('id') id: string, @Query() query: MessageQueryDto) {
    return this.chatService.listMessages(id, query.limit, query.before);
  }

  @Post(':id/messages')
  @ApiCreatedResponse({ description: 'Persist and broadcast a message.' })
  async createMessage(
    @Param('id') id: string,
    @Body() dto: CreateMessageDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.chatService.createMessage(id, dto.content, user);
  }
}

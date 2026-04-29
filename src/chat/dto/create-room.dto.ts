import { ApiProperty } from '@nestjs/swagger';
import { Matches, MaxLength, MinLength } from 'class-validator';

export class CreateRoomDto {
  @ApiProperty({ example: 'general' })
  @MinLength(3, { message: 'room name must be between 3 and 32 characters' })
  @MaxLength(32, { message: 'room name must be between 3 and 32 characters' })
  @Matches(/^[A-Za-z0-9-]+$/, {
    message: 'room name must contain only alphanumeric characters and hyphens',
  })
  name!: string;
}

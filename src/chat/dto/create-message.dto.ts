import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsString } from 'class-validator';

export class CreateMessageDto {
  @ApiProperty({ example: 'hello everyone', minLength: 1, maxLength: 1000 })
  @IsString({ message: 'content must be a string' })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  content!: string;
}

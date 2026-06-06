import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';

export class TestNotificationDto {
  @ApiProperty({
    description: 'FCM token to send test notification to',
    example: 'dGhpcyBpcyBhIHNhbXBsZSBGQ00gdG9rZW4...',
  })
  @IsNotEmpty()
  @IsString()
  token: string;
}

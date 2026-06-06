import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, IsOptional } from 'class-validator';

export class RegisterDeviceDto {
  @ApiProperty({
    description: 'Unique device identifier from the frontend',
    example: 'device-abc-123-xyz',
  })
  @IsNotEmpty()
  @IsString()
  deviceId: string;

  @ApiProperty({
    description: 'FCM token received from the frontend',
    example: 'dGhpcyBpcyBhIHNhbXBsZSBGQ00gdG9rZW4...',
  })
  @IsNotEmpty()
  @IsString()
  fcmToken: string;

  @ApiProperty({
    description: 'Device platform or type (e.g. android, ios, web)',
    example: 'android',
    required: false,
  })
  @IsOptional()
  @IsString()
  type?: string;
}

import { ApiProperty } from '@nestjs/swagger';
import { IsOptional, IsString } from 'class-validator';

export class SaveJobDto {
  @ApiProperty({
    description: 'Unique device identifier (camelCase)',
    example: 'device-abc-123-xyz',
    required: false,
  })
  @IsOptional()
  @IsString()
  deviceId?: string;

  @ApiProperty({
    description: 'Unique device identifier (lowercase)',
    example: 'device-abc-123-xyz',
    required: false,
  })
  @IsOptional()
  @IsString()
  deviceid?: string;

  @ApiProperty({
    description: 'Mongoose ID of the job to save/unsave (camelCase)',
    example: '64d1f2a3e3b0c44298fc1c14',
    required: false,
  })
  @IsOptional()
  @IsString()
  jobId?: string;

  @ApiProperty({
    description: 'Mongoose ID of the job to save/unsave (lowercase)',
    example: '64d1f2a3e3b0c44298fc1c14',
    required: false,
  })
  @IsOptional()
  @IsString()
  jobid?: string;
}

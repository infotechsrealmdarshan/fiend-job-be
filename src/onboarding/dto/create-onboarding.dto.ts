import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, IsArray, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';

export class OnboardingLocationDto {
  @ApiProperty({ description: 'Unique ID for this location entry', example: '1717582049123' })
  @IsNotEmpty()
  @IsString()
  id: string;

  @ApiProperty({ description: 'City name', example: 'London' })
  @IsNotEmpty()
  @IsString()
  city: string;

  @ApiProperty({ description: 'Postcode', example: 'E1 6AN' })
  @IsNotEmpty()
  @IsString()
  postcode: string;
}

export class CreateOnboardingDto {
  @ApiProperty({
    description: 'Device ID from the registered device',
    example: 'device-abc-123-xyz',
  })
  @IsNotEmpty()
  @IsString()
  deviceId: string;

  @ApiProperty({
    description: 'Array of locations',
    type: [OnboardingLocationDto],
  })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => OnboardingLocationDto)
  locations: OnboardingLocationDto[];
}

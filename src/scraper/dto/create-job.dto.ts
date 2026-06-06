import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class CreateJobDto {
  @ApiProperty({ example: 'London, UK' })
  @IsNotEmpty()
  @IsString()
  location: string;

  @ApiProperty({ example: 'E1 6AN' })
  @IsNotEmpty()
  @IsString()
  postcode: string;

  @ApiProperty({ example: 'Warehouse Associate' })
  @IsNotEmpty()
  @IsString()
  jobTitle: string;

  @ApiProperty({ example: 'Full-time' })
  @IsNotEmpty()
  @IsString()
  employmentType: string;

  @ApiProperty({ example: 'We are looking for dedicated warehouse workers.' })
  @IsNotEmpty()
  @IsString()
  description: string;

  @ApiProperty({ example: '£11.50/hr' })
  @IsNotEmpty()
  @IsString()
  payRate: string;

  @ApiProperty({ example: 'Immediate Start', required: false })
  @IsOptional()
  @IsString()
  firstDay?: string;

  @ApiProperty({ example: 'Mon-Fri, Nights', required: false })
  @IsOptional()
  @IsString()
  schedule?: string;

  @ApiProperty({ example: '40', required: false })
  @IsOptional()
  @IsString()
  hoursPerWeek?: string;

  @ApiProperty({ example: 'https://amazon.jobs/apply/12345', required: false })
  @IsOptional()
  @IsString()
  jobLink?: string;

  @ApiProperty({ example: 'recruitment@example.com', required: false })
  @IsOptional()
  @IsString()
  email?: string;

  @ApiProperty({ example: 'device-id-123', required: false })
  @IsOptional()
  @IsString()
  deviceId?: string;

  @ApiProperty({ example: 'device-id-123', required: false })
  @IsOptional()
  @IsString()
  deviceid?: string;
}

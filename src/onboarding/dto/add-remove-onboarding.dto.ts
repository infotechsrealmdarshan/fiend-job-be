import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';

export class AddLocationDto {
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

export class RemoveLocationDto {
  @ApiProperty({ description: 'Unique ID of the location entry to remove', example: '1717582049123' })
  @IsNotEmpty()
  @IsString()
  id: string;
}

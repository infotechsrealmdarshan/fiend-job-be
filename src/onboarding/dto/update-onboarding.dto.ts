import { ApiProperty } from '@nestjs/swagger';
import { IsArray, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';
import { OnboardingLocationDto } from './create-onboarding.dto';

export class UpdateOnboardingDto {
  @ApiProperty({
    description: 'Array of locations',
    type: [OnboardingLocationDto],
  })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => OnboardingLocationDto)
  locations: OnboardingLocationDto[];
}

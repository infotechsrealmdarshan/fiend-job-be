import { Controller, Post, Get, Put, Body, Param, HttpCode, HttpStatus, NotFoundException } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiParam } from '@nestjs/swagger';
import { OnboardingService } from './onboarding.service';
import { CreateOnboardingDto } from './dto/create-onboarding.dto';
import { UpdateOnboardingDto } from './dto/update-onboarding.dto';
import { AddLocationDto, RemoveLocationDto } from './dto/add-remove-onboarding.dto';

@ApiTags('onboarding')
@Controller('onboarding')
export class OnboardingController {
  constructor(private readonly onboardingService: OnboardingService) {}

  @Post()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Submit onboarding data with device ID and locations' })
  @ApiResponse({ status: 200, description: 'Onboarding data saved successfully' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  async createOnboarding(@Body() dto: CreateOnboardingDto) {
    const onboarding = await this.onboardingService.createOnboarding(dto);
    return {
      success: true,
      message: 'Onboarding data saved successfully',
      data: onboarding,
    };
  }

  @Put(':deviceId')
  @ApiOperation({ summary: 'Update onboarding data for a specific device ID' })
  @ApiParam({ name: 'deviceId', description: 'The device ID to update' })
  @ApiResponse({ status: 200, description: 'Onboarding data updated successfully' })
  @ApiResponse({ status: 404, description: 'Device not found' })
  async updateOnboarding(
    @Param('deviceId') deviceId: string,
    @Body() dto: UpdateOnboardingDto,
  ) {
    const onboarding = await this.onboardingService.updateOnboarding(deviceId, dto);
    if (!onboarding) {
      throw new NotFoundException(`No onboarding data found for device "${deviceId}"`);
    }
    return {
      success: true,
      message: 'Onboarding data updated successfully',
      data: onboarding,
    };
  }

  @Post(':deviceId/add')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Add a location entry to onboarding lists' })
  @ApiParam({ name: 'deviceId', description: 'The device ID to modify' })
  @ApiResponse({ status: 200, description: 'Item added successfully' })
  async addToOnboarding(
    @Param('deviceId') deviceId: string,
    @Body() dto: AddLocationDto,
  ) {
    const onboarding = await this.onboardingService.addToOnboarding(deviceId, dto);
    return {
      success: true,
      message: 'Item added successfully',
      data: onboarding,
    };
  }

  @Post(':deviceId/remove')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Remove a location entry from onboarding lists' })
  @ApiParam({ name: 'deviceId', description: 'The device ID to modify' })
  @ApiResponse({ status: 200, description: 'Item removed successfully' })
  @ApiResponse({ status: 404, description: 'Device not found' })
  async removeFromOnboarding(
    @Param('deviceId') deviceId: string,
    @Body() dto: RemoveLocationDto,
  ) {
    const onboarding = await this.onboardingService.removeFromOnboarding(deviceId, dto);
    if (!onboarding) {
      throw new NotFoundException(`No onboarding data found for device "${deviceId}"`);
    }
    return {
      success: true,
      message: 'Item removed successfully',
      data: onboarding,
    };
  }

  @Get(':deviceId')
  @ApiOperation({ summary: 'Get postcodes by device ID' })
  @ApiParam({ name: 'deviceId', description: 'The device ID to look up' })
  @ApiResponse({ status: 200, description: 'Postcodes retrieved successfully' })
  @ApiResponse({ status: 404, description: 'Device not found' })
  async getByDeviceId(@Param('deviceId') deviceId: string) {
    const onboarding = await this.onboardingService.getByDeviceId(deviceId);
    if (!onboarding) {
      throw new NotFoundException(`No onboarding data found for device "${deviceId}"`);
    }
    return {
      success: true,
      data: onboarding,
    };
  }
}

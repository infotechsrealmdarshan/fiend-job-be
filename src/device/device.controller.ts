import { Controller, Post, Body, HttpCode, HttpStatus } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { DeviceService } from './device.service';
import { RegisterDeviceDto } from './dto/register-device.dto';

@ApiTags('devices')
@Controller('devices')
export class DeviceController {
  constructor(private readonly deviceService: DeviceService) {}

  @Post('register')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Register device with FCM token and device ID' })
  @ApiResponse({ status: 200, description: 'Device registered successfully' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  async registerDevice(@Body() dto: RegisterDeviceDto) {
    const device = await this.deviceService.registerDevice(dto);
    return {
      success: true,
      message: 'Device registered successfully',
      data: device,
    };
  }
}

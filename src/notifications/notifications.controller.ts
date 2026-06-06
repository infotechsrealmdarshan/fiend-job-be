import { Controller, Post, Body, HttpCode, HttpStatus } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { NotificationsService } from './notifications.service';
import { TestNotificationDto } from './dto/test-notification.dto';

@ApiTags('notifications')
@Controller('notifications')
export class NotificationsController {
  constructor(private readonly notificationsService: NotificationsService) {}

  @Post('test')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Send a test notification to a single FCM token (diagnostic endpoint)',
  })
  @ApiResponse({
    status: 200,
    description: 'Test result with full Firebase response, token info, and config diagnostics',
  })
  @ApiResponse({ status: 400, description: 'Validation failed — missing or empty token' })
  async testNotification(@Body() dto: TestNotificationDto) {
    return this.notificationsService.sendTestNotification(dto.token);
  }
}

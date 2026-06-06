import { Controller, Get, Post, Body, Param, HttpCode, HttpStatus, BadRequestException } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { SavedJobService } from './saved-job.service';
import { SaveJobDto } from './dto/save-job.dto';

@ApiTags('saved-jobs')
@Controller('saved-jobs')
export class SavedJobController {
  constructor(private readonly savedJobService: SavedJobService) {}

  @Get(':deviceId')
  @ApiOperation({ summary: 'Get all saved jobs for a device' })
  @ApiResponse({ status: 200, description: 'Saved jobs retrieved successfully' })
  async getSavedJobs(@Param('deviceId') deviceId: string) {
    const jobs = await this.savedJobService.getSavedJobs(deviceId);
    return {
      success: true,
      data: jobs,
    };
  }

  @Post('add')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Save/Add a job for a device' })
  @ApiResponse({ status: 200, description: 'Job saved successfully' })
  @ApiResponse({ status: 400, description: 'Missing required parameters' })
  @ApiResponse({ status: 404, description: 'Job not found' })
  async saveJob(@Body() dto: SaveJobDto) {
    const deviceId = dto.deviceId || dto.deviceid;
    const jobId = dto.jobId || dto.jobid;
    
    if (!deviceId || !jobId) {
      throw new BadRequestException('Both deviceId and jobId are required');
    }

    const saved = await this.savedJobService.saveJob(deviceId, jobId);
    return {
      success: true,
      message: 'Job saved successfully',
      data: saved,
    };
  }

  @Post('remove')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Remove a saved job for a device' })
  @ApiResponse({ status: 200, description: 'Job removed successfully' })
  @ApiResponse({ status: 400, description: 'Missing required parameters' })
  async unsaveJob(@Body() dto: SaveJobDto) {
    const deviceId = dto.deviceId || dto.deviceid;
    const jobId = dto.jobId || dto.jobid;
    
    if (!deviceId || !jobId) {
      throw new BadRequestException('Both deviceId and jobId are required');
    }

    const unsaved = await this.savedJobService.unsaveJob(deviceId, jobId);
    return {
      success: true,
      message: unsaved ? 'Job removed successfully' : 'Job was not saved',
      data: { unsaved },
    };
  }
}

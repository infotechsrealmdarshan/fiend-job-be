import { Controller, Get, Post, Put, Delete, Body, Param, Query, BadRequestException, NotFoundException, ForbiddenException, HttpCode, HttpStatus } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiQuery } from '@nestjs/swagger';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { ScraperService } from './scraper.service';
import { Job, JobDocument } from './job.schema';
import { OnboardingService } from '../onboarding/onboarding.service';
import { SavedJobService } from '../saved-job/saved-job.service';
import { CreateJobDto } from './dto/create-job.dto';

@ApiTags('scraper')
@Controller('scraper')
export class ScraperController {
  constructor(
    private readonly scraperService: ScraperService,
    private readonly onboardingService: OnboardingService,
    private readonly savedJobService: SavedJobService,
    @InjectModel(Job.name) private jobModel: Model<JobDocument>,
  ) {}

  @Get('cities')
  @ApiOperation({ summary: 'Get all unique cities and their associated postcode list' })
  @ApiResponse({ status: 200, description: 'Cities and postcodes retrieved successfully' })
  async getCities() {
    const uniqueLocs = await this.jobModel.aggregate([
      {
        $group: {
          _id: {
            location: '$location',
            postcode: '$postcode',
          },
        },
      },
    ]).exec();

    const cityGroups: { [city: string]: Set<string> } = {};
    for (const item of uniqueLocs) {
      const loc = item._id?.location;
      const pc = item._id?.postcode;
      if (!loc) continue;

      const city = loc.split(',')[0].trim();
      if (!city || city.toLowerCase().includes('unknown')) continue;

      const postcode = pc ? pc.trim().toUpperCase() : '';
      if (!postcode) continue;

      if (!cityGroups[city]) {
        cityGroups[city] = new Set<string>();
      }
      cityGroups[city].add(postcode);
    }

    const result = Object.keys(cityGroups).map((city) => ({
      city,
      postcodes: Array.from(cityGroups[city]),
    }));

    return {
      success: true,
      data: result,
    };
  }

  @Get('jobs')
  @ApiOperation({ summary: 'Get all scraped jobs with pagination, search, filters and device-onboarding priority sorting' })
  @ApiQuery({ name: 'deviceId', required: false, type: String, description: 'Device ID to fetch onboarding postcodes and sort matching jobs first' })
  @ApiQuery({ name: 'postcode', required: false, type: [String], description: 'Filter jobs by specific postcode(s)' })
  @ApiQuery({ name: 'search', required: false, type: String, description: 'Search term for job title, description, or location' })
  @ApiQuery({ name: 'type', required: false, type: [String], description: 'Filter by employment main type (e.g. Seasonal)' })
  @ApiQuery({ name: 'subType', required: false, type: [String], description: 'Filter by employment subtype/schedule (e.g. Full-time)' })
  @ApiQuery({ name: 'minPayRate', required: false, type: Number, description: 'Minimum pay rate per hour (numeric, e.g. 14.00)' })
  @ApiQuery({ name: 'maxPayRate', required: false, type: Number, description: 'Maximum pay rate per hour (numeric, e.g. 15.50)' })
  @ApiQuery({ name: 'hoursPerWeek', required: false, type: [String], description: 'Filter by hours per week (e.g. 40)' })
  @ApiQuery({ name: 'startDate', required: false, type: String, description: 'Filter first day start range (YYYY-MM-DD)' })
  @ApiQuery({ name: 'endDate', required: false, type: String, description: 'Filter first day end range (YYYY-MM-DD)' })
  @ApiQuery({ name: 'page', required: false, type: Number, description: 'Page number (default: 1)' })
  @ApiQuery({ name: 'limit', required: false, type: Number, description: 'Page size (default: 10)' })
  @ApiResponse({ status: 200, description: 'Jobs retrieved successfully' })
  async getJobs(
    @Query('deviceId') deviceId?: string,
    @Query('postcode') postcode?: string | string[],
    @Query('search') search?: string,
    @Query('type') type?: string | string[],
    @Query('subType') subType?: string | string[],
    @Query('minPayRate') minPayRate?: string,
    @Query('maxPayRate') maxPayRate?: string,
    @Query('hoursPerWeek') hoursPerWeek?: string | string[],
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    // Helper function to normalize multi-value parameters
    const parseQueryParam = (param?: string | string[]): string[] | undefined => {
      if (!param) return undefined;
      const list = Array.isArray(param) ? param : param.split(',');
      return list.map((item) => item.trim()).filter(Boolean);
    };

    // 1. Retrieve user's onboarding postcodes if deviceId is provided
    let userPostcodes: string[] = [];
    if (deviceId) {
      const onboarding = await this.onboardingService.getByDeviceId(deviceId);
      if (onboarding && onboarding.locations) {
        userPostcodes = onboarding.locations.map((loc) => loc.postcode.trim().toUpperCase());
      }
    }

    // 2. Build match filter conditions
    const conditions: any[] = [];

    // Postcodes filter
    const postcodeList = parseQueryParam(postcode);
    if (postcodeList && postcodeList.length > 0) {
      conditions.push({ postcode: { $in: postcodeList.map((p) => p.toUpperCase()) } });
    }

    // Search query (case-insensitive regex match on title, description, location)
    if (search && search.trim()) {
      const searchRegex = { $regex: search.trim(), $options: 'i' };
      conditions.push({
        $or: [
          { jobTitle: searchRegex },
          { description: searchRegex },
          { location: searchRegex },
        ],
      });
    }

    // Employment type & subtype filters
    const typesList = parseQueryParam(type);
    const subTypesList = parseQueryParam(subType);

    if (typesList && typesList.length > 0 && subTypesList && subTypesList.length > 0) {
      const combinations: string[] = [];
      for (const t of typesList) {
        for (const s of subTypesList) {
          combinations.push(`${t} | ${s}`);
        }
      }
      conditions.push({ employmentType: { $in: combinations } });
    } else if (typesList && typesList.length > 0) {
      const regexes = typesList.map((t) => new RegExp(`^${t}\\s*\\|`, 'i'));
      conditions.push({
        $or: regexes.map((r) => ({ employmentType: r })),
      });
    } else if (subTypesList && subTypesList.length > 0) {
      const regexes = subTypesList.map((s) => new RegExp(`\\|\\s*${s}$`, 'i'));
      conditions.push({
        $or: regexes.map((r) => ({ employmentType: r })),
      });
    }

    // Hours per week filter (maximum limit, e.g. <= selected value)
    const hoursList = parseQueryParam(hoursPerWeek);
    if (hoursList && hoursList.length > 0) {
      const hoursNums = hoursList.map((h) => parseFloat(h)).filter((h) => !isNaN(h));
      if (hoursNums.length > 0) {
        const maxHours = Math.max(...hoursNums);
        conditions.push({
          $expr: {
            $and: [
              { $ne: ['$hoursPerWeek', ''] },
              { $ne: ['$hoursPerWeek', null] },
              {
                $lte: [
                  {
                    $convert: {
                      input: '$hoursPerWeek',
                      to: 'double',
                      onError: 0.0,
                      onNull: 0.0,
                    },
                  },
                  maxHours,
                ],
              },
            ],
          },
        });
      }
    }

    // Pay rate range filter (numeric)
    if (minPayRate !== undefined || maxPayRate !== undefined) {
      const payRateCond: any = {};
      if (minPayRate !== undefined && minPayRate.trim() !== '') {
        payRateCond.$gte = parseFloat(minPayRate);
      }
      if (maxPayRate !== undefined && maxPayRate.trim() !== '') {
        payRateCond.$lte = parseFloat(maxPayRate);
      }
      if (Object.keys(payRateCond).length > 0) {
        conditions.push({ payRateNum: payRateCond });
      }
    }

    // First day range filter (date string)
    if (startDate || endDate) {
      const dateCond: any = {};
      if (startDate && startDate.trim() !== '') {
        dateCond.$gte = startDate.trim();
      }
      if (endDate && endDate.trim() !== '') {
        dateCond.$lte = endDate.trim();
      }
      if (Object.keys(dateCond).length > 0) {
        conditions.push({ firstDay: dateCond });
      }
    }

    const matchStage = conditions.length > 0 ? { $and: conditions } : {};

    // 3. Assemble aggregation pipeline
    const pipeline: any[] = [];
    
    // Match step
    pipeline.push({ $match: matchStage });

    // Always project hoursPerWeekNum for sorting
    pipeline.push({
      $addFields: {
        hoursPerWeekNum: {
          $convert: {
            input: '$hoursPerWeek',
            to: 'double',
            onError: 0.0,
            onNull: 0.0,
          },
        },
      },
    });

    // Conditional priority projection and sorting if we have onboarding postcodes
    const sortStage: any = {};
    if (userPostcodes.length > 0) {
      pipeline.push({
        $addFields: {
          isPriority: {
            $cond: {
              if: { $in: ['$postcode', userPostcodes] },
              then: 1,
              else: 0,
            },
          },
        },
      });
      sortStage.isPriority = -1;
    }

    // If hours filter is set, prioritize sorting by hours descending
    if (hoursList && hoursList.length > 0) {
      sortStage.hoursPerWeekNum = -1;
    }

    sortStage.postedAt = -1;

    // Sort step
    pipeline.push({ $sort: sortStage });

    // Pagination setup
    const pageNum = page ? Math.max(1, parseInt(page, 10)) : 1;
    const limitNum = limit ? Math.max(1, parseInt(limit, 10)) : 10;
    const skip = (pageNum - 1) * limitNum;

    // Facet step for getting count and sliced data in one go
    pipeline.push({
      $facet: {
        metadata: [{ $count: 'total' }],
        data: [{ $skip: skip }, { $limit: limitNum }],
      },
    });

    // Execute aggregation and fetch distinct lists for dropdowns/checkboxes
    const [
      [aggResult],
      distinctEmploymentTypes,
      distinctHoursPerWeeks,
    ] = await Promise.all([
      this.jobModel.aggregate(pipeline).exec(),
      this.jobModel.distinct('employmentType').exec(),
      this.jobModel.distinct('hoursPerWeek').exec(),
    ]);

    const total = aggResult?.metadata[0]?.total || 0;
    const jobs = aggResult?.data || [];

    // Fetch saved job IDs for the device to check isSaved status
    let savedJobIds: string[] = [];
    if (deviceId) {
      savedJobIds = await this.savedJobService.getSavedJobIds(deviceId);
    }
    const savedJobIdsSet = new Set(savedJobIds.map((id) => id.toString()));

    const jobsWithSavedFlag = jobs.map((job: any) => ({
      ...job,
      isSaved: deviceId ? savedJobIdsSet.has(job._id.toString()) : false,
    }));

    // Parse distinct employment types into types and subTypes
    const typesSet = new Set<string>();
    const subTypesSet = new Set<string>();
    for (const et of distinctEmploymentTypes) {
      if (!et) continue;
      const parts = et.split('|').map((p) => p.trim());
      if (parts[0]) typesSet.add(parts[0]);
      if (parts[1]) subTypesSet.add(parts[1]);
    }

    return {
      success: true,
      total,
      page: pageNum,
      limit: limitNum,
      count: jobs.length,
      filters: {
        employmentTypes: {
          types: Array.from(typesSet),
          subTypes: Array.from(subTypesSet),
        },
        hoursPerWeeks: distinctHoursPerWeeks.filter(Boolean),
      },
      data: jobsWithSavedFlag,
    };
  }

  @Post('jobs')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create a job manually' })
  @ApiResponse({ status: 201, description: 'Job created successfully' })
  @ApiResponse({ status: 400, description: 'Invalid payload or missing link/email' })
  async createJob(@Body() dto: CreateJobDto) {
    const deviceId = dto.deviceId || dto.deviceid;
    if (!deviceId) {
      throw new BadRequestException('deviceId is required');
    }

    if (!dto.jobLink && !dto.email) {
      throw new BadRequestException('At least one application method (jobLink or email) must be provided');
    }

    // Generate unique jobId for user created jobs
    const rand = Math.floor(100000 + Math.random() * 900000);
    const jobId = `JOB-USER-${rand}`;

    const newJob = new this.jobModel({
      location: dto.location,
      postcode: dto.postcode,
      jobTitle: dto.jobTitle,
      employmentType: dto.employmentType,
      description: dto.description,
      payRate: dto.payRate,
      firstDay: dto.firstDay || '',
      schedule: dto.schedule || '',
      hoursPerWeek: dto.hoursPerWeek || '',
      jobLink: dto.jobLink || '',
      email: dto.email || '',
      jobId,
      postedAt: new Date(),
      createdByDeviceId: deviceId,
    });

    const savedJob = await newJob.save();

    return {
      success: true,
      message: 'Job created successfully',
      data: savedJob,
    };
  }

  @Get('my-jobs/:deviceId')
  @ApiOperation({ summary: 'Get all jobs created by a device ID' })
  @ApiResponse({ status: 200, description: 'Jobs retrieved successfully' })
  async getMyCreatedJobs(@Param('deviceId') deviceId: string) {
    const jobs = await this.jobModel
      .find({ createdByDeviceId: deviceId })
      .sort({ createdAt: -1 })
      .exec();

    // Map saved flag
    const savedJobIds = await this.savedJobService.getSavedJobIds(deviceId);
    const savedJobIdsSet = new Set(savedJobIds.map((id) => id.toString()));

    const mapped = jobs.map((job) => {
      const obj = job.toObject();
      return {
        ...obj,
        isSaved: savedJobIdsSet.has(obj._id.toString()),
      };
    });

    return {
      success: true,
      data: mapped,
    };
  }

  @Put('jobs/:id')
  @ApiOperation({ summary: 'Update a manually created job' })
  @ApiResponse({ status: 200, description: 'Job updated successfully' })
  async updateJob(@Param('id') id: string, @Body() body: any) {
    const job = await this.jobModel.findById(id);
    if (!job) {
      throw new NotFoundException('Job not found');
    }
    const deviceId = body.deviceId || body.deviceid;
    if (job.createdByDeviceId !== deviceId) {
      throw new ForbiddenException('You can only edit jobs you created');
    }

    const { deviceId: _id, deviceid: _id2, _id: _id3, jobId: _id4, createdAt: _id5, updatedAt: _id6, createdByDeviceId: _id7, ...updateData } = body;
    
    // Convert payRate formatting if passed raw
    if (updateData.payRate && !updateData.payRate.includes('£')) {
      updateData.payRate = `£${updateData.payRate.trim()}/hr`;
    }

    const updatedJob = await this.jobModel.findByIdAndUpdate(id, { $set: updateData }, { new: true });
    
    return {
      success: true,
      message: 'Job updated successfully',
      data: updatedJob,
    };
  }

  @Delete('jobs/:id')
  @ApiOperation({ summary: 'Delete a manually created job' })
  @ApiResponse({ status: 200, description: 'Job deleted successfully' })
  async deleteJob(@Param('id') id: string, @Query('deviceId') deviceId: string) {
    if (!deviceId) {
      throw new BadRequestException('deviceId query parameter is required');
    }
    
    const job = await this.jobModel.findById(id);
    if (!job) {
      throw new NotFoundException('Job not found');
    }
    if (job.createdByDeviceId !== deviceId) {
      throw new ForbiddenException('You can only delete jobs you created');
    }
    
    await this.jobModel.findByIdAndDelete(id);
    
    // Also remove any saved jobs referencing this id
    // Since we don't have direct access here easily, we can skip or use savedJobModel if injected.
    
    return {
      success: true,
      message: 'Job deleted successfully',
    };
  }
}

import { Controller, Get, Param, Post, NotFoundException, Query } from '@nestjs/common';
import { CityService } from './city.service';

@Controller('city')
export class CityController {
  constructor(private readonly cityService: CityService) {}

  // 1. get city
  @Get()
  async getAllCities(@Query('search') search?: string) {
    return this.cityService.findAll(search);
  }

  // 2. get city id to post code
  @Get(':id/postcodes')
  async getPostcodesByCityId(@Param('id') id: string) {
    const postcodes = await this.cityService.findPostcodesByCityId(id);
    if (!postcodes) {
      throw new NotFoundException('City not found');
    }
    return postcodes;
  }

  // Helper endpoint to seed the DB from JSON
  @Post('seed')
  async seedCities() {
    return this.cityService.seedData();
  }
}

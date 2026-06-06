import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { City, CityDocument } from './schemas/city.schema';
import * as fs from 'fs';
import * as path from 'path';

@Injectable()
export class CityService {
  constructor(@InjectModel(City.name) private cityModel: Model<CityDocument>) {}

  async findAll(search?: string) {
    if (search) {
      return this.cityModel.find({ city: { $regex: search, $options: 'i' } }).exec();
    }
    return this.cityModel.find().exec();
  }

  async findPostcodesByCityId(id: string) {
    const city = await this.cityModel.findById(id).exec();
    if (!city) {
      return null;
    }
    return city.postcode;
  }

  async seedData() {
    try {
      const filePath = path.join(process.cwd(), 'scripts', 'uk_cities.json');
      const data = fs.readFileSync(filePath, 'utf-8');
      const cities = JSON.parse(data);

      await this.cityModel.deleteMany({}); // Clear existing

      const inserted = await this.cityModel.insertMany(cities);
      return { message: 'Data seeded successfully', count: inserted.length };
    } catch (error) {
      console.error('Error seeding data:', error);
      throw error;
    }
  }
}

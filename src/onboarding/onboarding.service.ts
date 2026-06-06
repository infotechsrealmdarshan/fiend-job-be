import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Onboarding, OnboardingDocument } from './onboarding.schema';
import { CreateOnboardingDto } from './dto/create-onboarding.dto';
import { UpdateOnboardingDto } from './dto/update-onboarding.dto';
import { AddLocationDto, RemoveLocationDto } from './dto/add-remove-onboarding.dto';

@Injectable()
export class OnboardingService {
  constructor(
    @InjectModel(Onboarding.name)
    private onboardingModel: Model<OnboardingDocument>,
  ) {}

  async createOnboarding(dto: CreateOnboardingDto): Promise<OnboardingDocument> {
    const onboarding = await this.onboardingModel.findOneAndUpdate(
      { deviceId: dto.deviceId },
      { locations: dto.locations ?? [] },
      { upsert: true, returnDocument: 'after' },
    );
    return onboarding;
  }

  async updateOnboarding(deviceId: string, dto: UpdateOnboardingDto): Promise<OnboardingDocument | null> {
    const onboarding = await this.onboardingModel.findOneAndUpdate(
      { deviceId },
      { locations: dto.locations ?? [] },
      { returnDocument: 'after' },
    );
    return onboarding;
  }

  async addToOnboarding(deviceId: string, dto: AddLocationDto): Promise<OnboardingDocument | null> {
    const formattedLocation = {
      id: dto.id,
      city: dto.city.trim(),
      postcode: dto.postcode.trim().toUpperCase(),
    };

    const onboarding = await this.onboardingModel.findOneAndUpdate(
      { deviceId },
      { $push: { locations: formattedLocation } },
      { upsert: true, returnDocument: 'after' },
    );
    return onboarding;
  }

  async removeFromOnboarding(deviceId: string, dto: RemoveLocationDto): Promise<OnboardingDocument | null> {
    const onboarding = await this.onboardingModel.findOneAndUpdate(
      { deviceId },
      { $pull: { locations: { id: dto.id } } },
      { returnDocument: 'after' },
    );
    return onboarding;
  }

  async getByDeviceId(deviceId: string): Promise<OnboardingDocument | null> {
    return this.onboardingModel.findOne({ deviceId }).exec();
  }
}

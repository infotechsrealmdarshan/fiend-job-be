import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ScheduleModule } from '@nestjs/schedule';
import { MongooseModule } from '@nestjs/mongoose';
import { DeviceModule } from './device/device.module';
import { OnboardingModule } from './onboarding/onboarding.module';
import { ScraperModule } from './scraper/scraper.module';
import { NotificationsModule } from './notifications/notifications.module';
import { SavedJobModule } from './saved-job/saved-job.module';
import { CityModule } from './city/city.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    MongooseModule.forRoot(process.env.MONGODB_URI || ""),
    ScheduleModule.forRoot(),
    DeviceModule,
    OnboardingModule,
    ScraperModule,
    NotificationsModule,
    SavedJobModule,
    CityModule,
  ],
})
export class AppModule { }

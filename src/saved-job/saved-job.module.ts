import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { SavedJob, SavedJobSchema } from './saved-job.schema';
import { SavedJobService } from './saved-job.service';
import { SavedJobController } from './saved-job.controller';
import { Job, JobSchema } from '../scraper/job.schema';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: SavedJob.name, schema: SavedJobSchema },
      { name: Job.name, schema: JobSchema },
    ]),
  ],
  controllers: [SavedJobController],
  providers: [SavedJobService],
  exports: [SavedJobService],
})
export class SavedJobModule {}

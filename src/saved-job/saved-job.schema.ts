import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Schema as MongooseSchema } from 'mongoose';
import { Job } from '../scraper/job.schema';

export type SavedJobDocument = SavedJob & Document;

@Schema({ timestamps: true })
export class SavedJob {
  @Prop({ required: true, index: true })
  deviceId: string;

  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'Job', required: true })
  job: Job;
}

export const SavedJobSchema = SchemaFactory.createForClass(SavedJob);

// Prevent duplicate saved jobs for the same deviceId and job
SavedJobSchema.index({ deviceId: 1, job: 1 }, { unique: true });

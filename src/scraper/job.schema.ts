import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

export type JobDocument = Job & Document;

@Schema({ timestamps: true })
export class Job {
  @Prop()
  location: string;

  @Prop()
  postcode: string;

  @Prop()
  jobTitle: string;

  @Prop()
  employmentType: string;

  @Prop()
  description: string;

  @Prop()
  payRate: string;

  @Prop()
  firstDay: string;

  @Prop()
  schedule: string;

  @Prop()
  hoursPerWeek: string;

  @Prop()
  jobLink: string;

  @Prop()
  email: string;

  @Prop()
  jobId: string;

  @Prop()
  postedAt: Date;

  @Prop({ unique: true, sparse: true })
  telegramPostId: string;

  @Prop({ index: true })
  createdByDeviceId: string;
}

export const JobSchema = SchemaFactory.createForClass(Job);

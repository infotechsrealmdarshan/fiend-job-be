import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

@Schema({ _id: false })
export class OnboardingLocation {
  @Prop({ required: true })
  id: string;

  @Prop({ required: true })
  city: string;

  @Prop({ required: true })
  postcode: string;
}

const OnboardingLocationSchema = SchemaFactory.createForClass(OnboardingLocation);

export type OnboardingDocument = Onboarding & Document;

@Schema({ timestamps: true })
export class Onboarding {
  @Prop({ required: true, unique: true })
  deviceId: string;

  @Prop({ type: [OnboardingLocationSchema], default: [] })
  locations: OnboardingLocation[];
}

export const OnboardingSchema = SchemaFactory.createForClass(Onboarding);

import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

export type DeviceDocument = Device & Document;

@Schema({ timestamps: true })
export class Device {
  @Prop({ required: true, unique: true })
  deviceId: string;

  @Prop({ required: true })
  fcmToken: string;

  @Prop()
  type: string;

  @Prop({ default: true })
  isActive: boolean;

  @Prop()
  tokenType: string;
}

export const DeviceSchema = SchemaFactory.createForClass(Device);

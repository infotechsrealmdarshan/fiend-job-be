import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

export type CityDocument = City & Document;

@Schema({ timestamps: true })
export class City {
  @Prop({ required: true, unique: true })
  city: string;

  @Prop([String])
  postcode: string[];
}

export const CitySchema = SchemaFactory.createForClass(City);

// Add transform to return 'id' instead of '_id'
CitySchema.set('toJSON', {
  virtuals: true,
  versionKey: false,
  transform: function (doc, ret: any) {
    ret.id = ret._id;
    delete ret._id;
  },
});

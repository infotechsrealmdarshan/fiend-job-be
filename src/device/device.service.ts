import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Device, DeviceDocument } from './device.schema';
import { RegisterDeviceDto } from './dto/register-device.dto';

@Injectable()
export class DeviceService {
  constructor(
    @InjectModel(Device.name) private deviceModel: Model<DeviceDocument>,
  ) {}

  async registerDevice(dto: RegisterDeviceDto): Promise<DeviceDocument | null> {
    // Check if the device is already registered with the exact same deviceId, fcmToken, and type
    const existing = await this.deviceModel.findOne({
      deviceId: dto.deviceId,
      fcmToken: dto.fcmToken,
      type: dto.type,
    }).exec();

    if (existing) {
      // If already registered with the same details, return without updating
      return existing;
    }

    // Otherwise, register/update the device
    const device = await this.deviceModel.findOneAndUpdate(
      { deviceId: dto.deviceId },
      { fcmToken: dto.fcmToken, type: dto.type },
      { upsert: true, returnDocument: 'after' },
    ).exec();
    return device;
  }
}

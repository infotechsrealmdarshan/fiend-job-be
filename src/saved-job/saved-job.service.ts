import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { SavedJob, SavedJobDocument } from './saved-job.schema';
import { Job, JobDocument } from '../scraper/job.schema';

@Injectable()
export class SavedJobService {
  constructor(
    @InjectModel(SavedJob.name) private savedJobModel: Model<SavedJobDocument>,
    @InjectModel(Job.name) private jobModel: Model<JobDocument>,
  ) {}

  /**
   * Saves a job for a device.
   */
  async saveJob(deviceId: string, jobId: string): Promise<SavedJobDocument> {
    // 1. Verify that the job exists
    const jobExists = await this.jobModel.findById(jobId).exec();
    if (!jobExists) {
      throw new NotFoundException(`Job with ID ${jobId} not found`);
    }

    // 2. Return existing if already saved
    const existing = await this.savedJobModel.findOne({ deviceId, job: new Types.ObjectId(jobId) as any }).exec();
    if (existing) {
      return existing;
    }

    // 3. Create a new saved job record
    const saved = new this.savedJobModel({ deviceId, job: new Types.ObjectId(jobId) });
    return saved.save();
  }

  /**
   * Unsaves a job for a device.
   */
  async unsaveJob(deviceId: string, jobId: string): Promise<boolean> {
    const result = await this.savedJobModel.deleteOne({ deviceId, job: new Types.ObjectId(jobId) as any }).exec();
    return result.deletedCount > 0;
  }

  /**
   * Retrieves all saved jobs for a device, populated with job details.
   */
  async getSavedJobs(deviceId: string): Promise<Job[]> {
    const savedJobs = await this.savedJobModel
      .find({ deviceId })
      .populate('job')
      .sort({ createdAt: -1 })
      .exec();

    // Map to just the job details, filtering out any orphaned links
    return savedJobs
      .map((item) => item.job)
      .filter((job) => job !== null && job !== undefined);
  }

  /**
   * Checks if a specific job is saved by a device.
   */
  async isJobSaved(deviceId: string, jobId: string): Promise<boolean> {
    const count = await this.savedJobModel.countDocuments({ deviceId, job: new Types.ObjectId(jobId) as any }).exec();
    return count > 0;
  }

  /**
   * Gets a set of saved job IDs (as string) for a device.
   * Useful for batch queries or checking saved status when returning all jobs.
   */
  async getSavedJobIds(deviceId: string): Promise<string[]> {
    const saved = await this.savedJobModel.find({ deviceId }).select('job').exec();
    return saved.map((item) => item.job ? item.job.toString() : '').filter(Boolean);
  }
}

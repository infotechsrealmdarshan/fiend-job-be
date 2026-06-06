import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import axios from 'axios';
import * as cheerio from 'cheerio';
import { Cron } from '@nestjs/schedule';
import * as https from 'https';
import { Job, JobDocument } from './job.schema';
import { NotificationsService } from '../notifications/notifications.service';

@Injectable()
export class ScraperService {
  private readonly logger = new Logger(ScraperService.name);
  private readonly telegramUrl = 'https://t.me/s/amazonukjobsalert';

  constructor(
    @InjectModel(Job.name) private jobModel: Model<JobDocument>,
    private readonly notificationsService: NotificationsService,
  ) { }

  @Cron('*/1 * * * *')
  async handleCron() {
    this.logger.log('Cron triggered: scraping jobs...');
    try {
      const result = await this.scrapeJobs();
      this.logger.log(`Cron job scraping completed: ${JSON.stringify(result)}`);
    } catch (error: any) {
      this.logger.error(`Cron job scraping failed: ${error.message}`);
    }
  }

  async scrapeJobs(): Promise<{ total: number; newJobs: number; skipped: number }> {
    this.logger.log('Starting scrape from Telegram channel...');
    const jobs: any[] = [];
    let beforeId: string | null = null;
    let shouldContinue = true;
    let fetchCount = 0;
    const maxFetches = 10; // Safety limit to prevent infinite loops

    const offset = 5.5 * 60 * 60 * 1000;
    const todayIST = new Date(Date.now() + offset);

    while (shouldContinue && fetchCount < maxFetches) {
      fetchCount++;
      const url = beforeId 
        ? `${this.telegramUrl}?before=${beforeId}` 
        : this.telegramUrl;

      this.logger.log(`Fetching Telegram jobs from: ${url}`);
      
      let html: string;
      try {
        const response = await axios.get(url, {
          headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/115.0.0.0 Safari/537.36'
          },
          httpsAgent: new https.Agent({ family: 4 })
        });
        html = response.data;
      } catch (err: any) {
        this.logger.error(`Failed to fetch URL ${url}: ${err.message}`);
        break;
      }

      const $ = cheerio.load(html);
      const messageElements = $('.tgme_widget_message');
      
      if (messageElements.length === 0) {
        this.logger.log('No message elements found on page. Ending pagination.');
        break;
      }

      this.logger.log(`Fetch #${fetchCount}: Found ${messageElements.length} message elements`);

      // Find the ID of the oldest message in this batch to use for pagination
      // First element is the oldest because Telegram lists them chronologically (top to bottom)
      const firstMsgEl = messageElements.first();
      const firstPostId = firstMsgEl.attr('data-post') || '';
      const firstIdMatch = firstPostId.match(/\/(\d+)$/);
      if (firstIdMatch) {
        beforeId = firstIdMatch[1];
      } else {
        shouldContinue = false;
      }

      // Check the newest message in this batch (the last one)
      // If the newest message is already older than today, then this entire batch (and all older ones) are older than today.
      const lastMsgEl = messageElements.last();
      const lastTimeEl = lastMsgEl.find('time');
      const lastDatetimeAttr = lastTimeEl.attr('datetime');
      const lastPostedAt = lastDatetimeAttr ? new Date(lastDatetimeAttr) : new Date();
      const lastPostedAtIST = new Date(lastPostedAt.getTime() + offset);
      
      const lastIsSameDay =
        lastPostedAtIST.getUTCDate() === todayIST.getUTCDate() &&
        lastPostedAtIST.getUTCMonth() === todayIST.getUTCMonth() &&
        lastPostedAtIST.getUTCFullYear() === todayIST.getUTCFullYear();
      
      if (!lastIsSameDay && lastPostedAtIST.getTime() < todayIST.getTime()) {
        const lastDateStr = lastPostedAtIST.toISOString().slice(0, 10);
        const todayDateStr = todayIST.toISOString().slice(0, 10);
        this.logger.log(`Newest message in batch is from ${lastDateStr}, older than today (${todayDateStr}). Stopping pagination.`);
        break;
      }

      // Process messages in this batch
      let batchProcessedCount = 0;
      let batchTodayCount = 0;

      messageElements.each((_, el) => {
        const msgTextEl = $(el).find('.tgme_widget_message_text');
        if (msgTextEl.length === 0) return;

        const element = msgTextEl.clone();
        element.find('br').replaceWith('\n');
        const text = element.text();
        const parsed = this.parseJobText(text);
        if (parsed) {
          // Extract publication date/time
          const timeEl = $(el).find('time');
          const datetimeAttr = timeEl.attr('datetime');
          const postedAt = datetimeAttr ? new Date(datetimeAttr) : new Date();
          const postedAtIST = new Date(postedAt.getTime() + offset);

          const isSameDay =
            postedAtIST.getUTCDate() === todayIST.getUTCDate() &&
            postedAtIST.getUTCMonth() === todayIST.getUTCMonth() &&
            postedAtIST.getUTCFullYear() === todayIST.getUTCFullYear();

          if (!isSameDay) return;

          batchTodayCount++;
          parsed.postedAt = postedAtIST;

          // Extract Telegram post ID
          const dataPost = $(el).attr('data-post') || '';
          parsed.telegramPostId = dataPost;

          // Skip spam/broken/test messages
          const isSpam =
            !parsed.jobTitle ||
            parsed.jobTitle.trim() === '' ||
            parsed.jobTitle.endsWith('|') ||
            parsed.employmentType === '|' ||
            (parsed.location && parsed.location.toLowerCase().includes('unknown')) ||
            (parsed.payRate && parsed.payRate.length > 50);

          if (isSpam) {
            return;
          }

          jobs.push(parsed);
          batchProcessedCount++;
        }
      });

      this.logger.log(`Batch processed: ${batchTodayCount} from today, ${batchProcessedCount} valid jobs parsed`);

      // Check the oldest message in this batch (the first one)
      // If the first message is older than today, then we have crossed the boundary into yesterday, and we don't need to paginate further
      const firstTimeEl = firstMsgEl.find('time');
      const firstDatetimeAttr = firstTimeEl.attr('datetime');
      const firstPostedAt = firstDatetimeAttr ? new Date(firstDatetimeAttr) : new Date();
      const firstPostedAtIST = new Date(firstPostedAt.getTime() + offset);
      
      const firstIsSameDay =
        firstPostedAtIST.getUTCDate() === todayIST.getUTCDate() &&
        firstPostedAtIST.getUTCMonth() === todayIST.getUTCMonth() &&
        firstPostedAtIST.getUTCFullYear() === todayIST.getUTCFullYear();

      if (!firstIsSameDay && firstPostedAtIST.getTime() < todayIST.getTime()) {
        this.logger.log('Oldest message in batch is older than today. Crossed boundary into yesterday, ending pagination.');
        shouldContinue = false;
      }
    }

    this.logger.log(`Finished crawling. Total jobs collected from all pages: ${jobs.length}`);

    let newJobs = 0;
    let skipped = 0;

    for (const job of jobs) {
      try {
        const exists = await this.jobModel.exists({ telegramPostId: job.telegramPostId });
        if (!exists) {
          const createdJob = await this.jobModel.create(job);
          newJobs++;
          // Trigger push notifications asynchronously
          this.notificationsService.sendNotificationsForJob(createdJob).catch((err) => {
            this.logger.error(`Failed to send notifications for job ${createdJob.jobId}: ${err.message}`);
          });
        } else {
          skipped++;
        }
      } catch (error: any) {
        this.logger.error(`Error saving job: ${error.message}`);
      }
    }

    return { total: jobs.length, newJobs, skipped };
  }

  private parseJobText(text: string): any | null {
    try {
      // Extract location line: "📍 Poole, England (Bournemouth) BH15 2AA"
      const locationMatch = text.match(/📍\s*(.+?)(?:\n|$)/);
      const fullLocation = locationMatch ? locationMatch[1].trim() : '';

      // Extract postcode from location (UK postcode pattern)
      const postcodeMatch = fullLocation.match(/([A-Z]{1,2}\d[A-Z\d]?\s*\d[A-Z]{2})\s*$/i);
      const postcode = postcodeMatch ? postcodeMatch[1].trim().toUpperCase() : '';

      // Address is location without the postcode
      const location = postcode
        ? fullLocation.replace(postcode, '').trim()
        : fullLocation;

      // 🏷️ Warehouse Operative | 1
      const titleMatch = text.match(/🏷️\s*(.+?)(?:\n|$)/);
      const jobTitle = titleMatch ? titleMatch[1].trim() : '';

      // 💼 Seasonal | Full-time
      const typeMatch = text.match(/💼\s*(.+?)(?:\n|$)/);
      const employmentType = typeMatch ? typeMatch[1].trim() : '';

      // 💬 Pick, pack and ship parcels
      const descMatch = text.match(/💬\s*(.+?)(?:\n|$)/);
      const description = descMatch ? descMatch[1].trim() : '';

      // 💰 £14.30 /hr
      const payMatch = text.match(/💰\s*(.+?)(?:\n|$)/);
      const payRate = payMatch ? payMatch[1].trim() : '';

      // 📅 First Day: 2026-06-09
      const dateMatch = text.match(/📅\s*First Day:\s*(.+?)(?:\n|$)/);
      const firstDay = dateMatch ? dateMatch[1].trim() : '';

      // ⏰ Schedule: Tue, Wed, Thu, Fri 23:45 - 10:15
      const scheduleMatch = text.match(/⏰\s*Schedule:\s*(.+?)(?:\n|$)/);
      const schedule = scheduleMatch ? scheduleMatch[1].trim() : '';

      // 🕐 Hours/Week: 40
      const hoursMatch = text.match(/🕐\s*Hours\/Week:\s*(.+?)(?:\n|$)/);
      const hoursPerWeek = hoursMatch ? hoursMatch[1].trim() : '';

      // 🔗 https://www.jobsatamazon.co.uk/app#/jobDetail?jobId=JOB-UK-...
      const linkMatch = text.match(/(https:\/\/www\.jobsatamazon\.co\.uk\S+)/);
      const jobLink = linkMatch ? linkMatch[1].trim() : '';

      // Extract jobId from link
      const jobIdMatch = jobLink ? jobLink.match(/jobId=(JOB-UK-\d+)/) : null;
      const jobId = jobIdMatch ? jobIdMatch[1] : '';

      return {
        location,
        postcode,
        jobTitle,
        employmentType,
        description,
        payRate,
        firstDay,
        schedule,
        hoursPerWeek,
        jobLink,
        jobId,
      };
    } catch {
      return null;
    }
  }
}

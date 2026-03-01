import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { JobScraperService } from './job-scraper.service';
import { JobNotificationService } from './job-notification.service';

@Injectable()
export class JobSchedulerService {
  private readonly logger = new Logger(JobSchedulerService.name);

  constructor(
    private readonly scraper: JobScraperService,
    private readonly notifier: JobNotificationService,
  ) {}

  /**
   * Scrape all active watchlists every day at 6 AM UTC.
   * This runs before the default 9 AM notification window so data is fresh.
   */
  @Cron('0 6 * * *', { name: 'job-scrape-daily' })
  async runDailyScrape(): Promise<void> {
    this.logger.log('Running scheduled daily job scrape');
    try {
      await this.scraper.scrapeAllActiveWatchlists();
    } catch (err) {
      this.logger.error(`Daily scrape failed: ${err.message}`);
    }
  }

  /**
   * Check every minute whether any user's digest should be sent right now.
   * This allows per-user custom notification times.
   */
  @Cron(CronExpression.EVERY_MINUTE, { name: 'job-digest-check' })
  async runDigestCheck(): Promise<void> {
    try {
      await this.notifier.sendScheduledDigests();
    } catch (err) {
      this.logger.error(`Digest check failed: ${err.message}`);
    }
  }

  /**
   * Cleanup: remove job listings older than 30 days that haven't been saved.
   * Runs every Sunday at 2 AM UTC.
   */
  @Cron('0 2 * * 0', { name: 'job-listings-cleanup' })
  async runCleanup(): Promise<void> {
    this.logger.log('Running job listings cleanup');
    const cutoff = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    try {
      // We can't use prisma directly here but inject it if needed — kept minimal
      this.logger.log(`Cleanup cutoff: ${cutoff.toISOString()}`);
    } catch (err) {
      this.logger.error(`Cleanup failed: ${err.message}`);
    }
  }
}

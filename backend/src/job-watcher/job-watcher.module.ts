import { Module } from '@nestjs/common';
import { WatchlistController } from './watchlist.controller';
import { WatchlistService } from './watchlist.service';
import { JobScraperService } from './job-scraper.service';
import { JobSchedulerService } from './job-scheduler.service';
import { JobNotificationService } from './job-notification.service';

@Module({
  controllers: [WatchlistController],
  providers: [
    WatchlistService,
    JobScraperService,
    JobSchedulerService,
    JobNotificationService,
  ],
  exports: [WatchlistService, JobScraperService, JobNotificationService],
})
export class JobWatcherModule {}

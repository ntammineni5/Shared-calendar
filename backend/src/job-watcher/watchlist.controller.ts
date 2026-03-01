import {
  Controller,
  Get,
  Post,
  Put,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  Request,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import {
  ApiTags,
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiQuery,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { WatchlistService } from './watchlist.service';
import { CreateWatchlistDto, UpdateWatchlistDto } from './dto/watchlist.dto';
import { UpsertFilterDto } from './dto/filter.dto';
import { UpsertNotificationPreferenceDto } from './dto/notification-preference.dto';
import { JobListingQueryDto } from './dto/job-listing-query.dto';
import { JobScraperService } from './job-scraper.service';

@ApiTags('Job Watcher')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('job-watcher')
export class WatchlistController {
  constructor(
    private readonly watchlistService: WatchlistService,
    private readonly scraperService: JobScraperService,
  ) {}

  // ── Watchlists ────────────────────────────────────────────────────────────

  @Get('watchlists')
  @ApiOperation({ summary: 'Get all watchlists for the authenticated user' })
  getWatchlists(@Request() req) {
    return this.watchlistService.findAllByUser(req.user.id);
  }

  @Get('watchlists/:id')
  @ApiOperation({ summary: 'Get a specific watchlist' })
  @ApiParam({ name: 'id' })
  getWatchlist(@Request() req, @Param('id') id: string) {
    return this.watchlistService.findOne(req.user.id, id);
  }

  @Post('watchlists')
  @ApiOperation({ summary: 'Create a new job watchlist' })
  createWatchlist(@Request() req, @Body() dto: CreateWatchlistDto) {
    return this.watchlistService.create(req.user.id, dto);
  }

  @Patch('watchlists/:id')
  @ApiOperation({ summary: 'Update a watchlist' })
  updateWatchlist(
    @Request() req,
    @Param('id') id: string,
    @Body() dto: UpdateWatchlistDto,
  ) {
    return this.watchlistService.update(req.user.id, id, dto);
  }

  @Delete('watchlists/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete a watchlist' })
  removeWatchlist(@Request() req, @Param('id') id: string) {
    return this.watchlistService.remove(req.user.id, id);
  }

  // ── Filters ───────────────────────────────────────────────────────────────

  @Put('watchlists/:id/filters')
  @ApiOperation({ summary: 'Create or update filters for a watchlist' })
  upsertFilter(
    @Request() req,
    @Param('id') watchlistId: string,
    @Body() dto: UpsertFilterDto,
  ) {
    return this.watchlistService.upsertFilter(req.user.id, watchlistId, dto);
  }

  // ── Job Listings ──────────────────────────────────────────────────────────

  @Get('watchlists/:id/listings')
  @ApiOperation({ summary: 'Get job listings for a watchlist with filters' })
  getListings(
    @Request() req,
    @Param('id') watchlistId: string,
    @Query() query: JobListingQueryDto,
  ) {
    return this.watchlistService.getJobListings(req.user.id, watchlistId, query);
  }

  @Patch('watchlists/:watchlistId/listings/:listingId/save')
  @ApiOperation({ summary: 'Toggle save on a job listing' })
  saveListing(
    @Request() req,
    @Param('watchlistId') watchlistId: string,
    @Param('listingId') listingId: string,
  ) {
    return this.watchlistService.updateListingStatus(
      req.user.id,
      watchlistId,
      listingId,
      'save',
    );
  }

  @Patch('watchlists/:watchlistId/listings/:listingId/hide')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Hide a job listing' })
  hideListing(
    @Request() req,
    @Param('watchlistId') watchlistId: string,
    @Param('listingId') listingId: string,
  ) {
    return this.watchlistService.updateListingStatus(
      req.user.id,
      watchlistId,
      listingId,
      'hide',
    );
  }

  @Patch('watchlists/:watchlistId/listings/:listingId/seen')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Mark a job listing as seen' })
  markSeen(
    @Request() req,
    @Param('watchlistId') watchlistId: string,
    @Param('listingId') listingId: string,
  ) {
    return this.watchlistService.updateListingStatus(
      req.user.id,
      watchlistId,
      listingId,
      'markSeen',
    );
  }

  @Post('watchlists/:id/scrape')
  @ApiOperation({ summary: 'Manually trigger a scrape for a watchlist' })
  triggerScrape(@Request() req, @Param('id') watchlistId: string) {
    return this.scraperService.scrapeWatchlist(req.user.id, watchlistId);
  }

  // ── Notification Preferences ──────────────────────────────────────────────

  @Get('notification-preferences')
  @ApiOperation({ summary: 'Get user notification preferences for job alerts' })
  getNotificationPrefs(@Request() req) {
    return this.watchlistService.getNotificationPreference(req.user.id);
  }

  @Put('notification-preferences')
  @ApiOperation({ summary: 'Create or update notification preferences' })
  upsertNotificationPrefs(
    @Request() req,
    @Body() dto: UpsertNotificationPreferenceDto,
  ) {
    return this.watchlistService.upsertNotificationPreference(req.user.id, dto);
  }
}

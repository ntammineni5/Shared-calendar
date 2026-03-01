import {
  Injectable,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../common/prisma/prisma.service';
import { CreateWatchlistDto, UpdateWatchlistDto } from './dto/watchlist.dto';
import { UpsertFilterDto } from './dto/filter.dto';
import { UpsertNotificationPreferenceDto } from './dto/notification-preference.dto';
import { JobListingQueryDto } from './dto/job-listing-query.dto';
import { Prisma } from '@prisma/client';

@Injectable()
export class WatchlistService {
  constructor(private readonly prisma: PrismaService) {}

  // ── Watchlists ────────────────────────────────────────────────────────────

  async findAllByUser(userId: string) {
    return this.prisma.jobWatchlist.findMany({
      where: { userId },
      include: {
        filters: true,
        _count: { select: { jobListings: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOne(userId: string, watchlistId: string) {
    const watchlist = await this.prisma.jobWatchlist.findUnique({
      where: { id: watchlistId },
      include: { filters: true },
    });

    if (!watchlist) throw new NotFoundException('Watchlist not found');
    if (watchlist.userId !== userId) throw new ForbiddenException();

    return watchlist;
  }

  async create(userId: string, dto: CreateWatchlistDto) {
    return this.prisma.jobWatchlist.create({
      data: {
        userId,
        name: dto.name,
        description: dto.description,
        keywords: dto.keywords,
        sources: dto.sources ?? ['INDEED', 'LINKEDIN', 'REMOTEOK'],
        isActive: dto.isActive ?? true,
        // Create a default filter at the same time
        filters: {
          create: {
            workplaceType: 'ANY',
            visaSponsorship: 'ANY',
            experienceLevel: 'ANY',
            isFullTime: true,
            postedWithinDays: 7,
          },
        },
      },
      include: { filters: true },
    });
  }

  async update(userId: string, watchlistId: string, dto: UpdateWatchlistDto) {
    await this.findOne(userId, watchlistId);

    return this.prisma.jobWatchlist.update({
      where: { id: watchlistId },
      data: {
        ...(dto.name !== undefined && { name: dto.name }),
        ...(dto.description !== undefined && { description: dto.description }),
        ...(dto.keywords !== undefined && { keywords: dto.keywords }),
        ...(dto.sources !== undefined && { sources: dto.sources }),
        ...(dto.isActive !== undefined && { isActive: dto.isActive }),
      },
      include: { filters: true },
    });
  }

  async remove(userId: string, watchlistId: string) {
    await this.findOne(userId, watchlistId);
    await this.prisma.jobWatchlist.delete({ where: { id: watchlistId } });
  }

  // ── Filters ───────────────────────────────────────────────────────────────

  async upsertFilter(userId: string, watchlistId: string, dto: UpsertFilterDto) {
    await this.findOne(userId, watchlistId);

    return this.prisma.jobFilter.upsert({
      where: { watchlistId },
      create: {
        watchlistId,
        locations: dto.locations ?? [],
        remoteOnly: dto.remoteOnly ?? false,
        workplaceType: dto.workplaceType ?? 'ANY',
        minSalary: dto.minSalary,
        maxSalary: dto.maxSalary,
        currency: dto.currency ?? 'USD',
        experienceLevel: dto.experienceLevel ?? 'ANY',
        visaSponsorship: dto.visaSponsorship ?? 'ANY',
        requireH1b: dto.requireH1b ?? false,
        isFullTime: dto.isFullTime ?? true,
        isPartTime: dto.isPartTime ?? false,
        isContract: dto.isContract ?? false,
        isInternship: dto.isInternship ?? false,
        requiredSkills: dto.requiredSkills ?? [],
        excludedSkills: dto.excludedSkills ?? [],
        excludedCompanies: dto.excludedCompanies ?? [],
        targetCompanies: dto.targetCompanies ?? [],
        postedWithinDays: dto.postedWithinDays ?? 7,
      },
      update: {
        ...(dto.locations !== undefined && { locations: dto.locations }),
        ...(dto.remoteOnly !== undefined && { remoteOnly: dto.remoteOnly }),
        ...(dto.workplaceType !== undefined && { workplaceType: dto.workplaceType }),
        ...(dto.minSalary !== undefined && { minSalary: dto.minSalary }),
        ...(dto.maxSalary !== undefined && { maxSalary: dto.maxSalary }),
        ...(dto.currency !== undefined && { currency: dto.currency }),
        ...(dto.experienceLevel !== undefined && { experienceLevel: dto.experienceLevel }),
        ...(dto.visaSponsorship !== undefined && { visaSponsorship: dto.visaSponsorship }),
        ...(dto.requireH1b !== undefined && { requireH1b: dto.requireH1b }),
        ...(dto.isFullTime !== undefined && { isFullTime: dto.isFullTime }),
        ...(dto.isPartTime !== undefined && { isPartTime: dto.isPartTime }),
        ...(dto.isContract !== undefined && { isContract: dto.isContract }),
        ...(dto.isInternship !== undefined && { isInternship: dto.isInternship }),
        ...(dto.requiredSkills !== undefined && { requiredSkills: dto.requiredSkills }),
        ...(dto.excludedSkills !== undefined && { excludedSkills: dto.excludedSkills }),
        ...(dto.excludedCompanies !== undefined && { excludedCompanies: dto.excludedCompanies }),
        ...(dto.targetCompanies !== undefined && { targetCompanies: dto.targetCompanies }),
        ...(dto.postedWithinDays !== undefined && { postedWithinDays: dto.postedWithinDays }),
      },
    });
  }

  // ── Job Listings ──────────────────────────────────────────────────────────

  async getJobListings(userId: string, watchlistId: string, query: JobListingQueryDto) {
    await this.findOne(userId, watchlistId);

    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const skip = (page - 1) * limit;

    const where: Prisma.JobListingWhereInput = {
      watchlistId,
      isHidden: false,
      ...(query.isNew !== undefined && { isNew: query.isNew }),
      ...(query.isSaved !== undefined && { isSaved: query.isSaved }),
      ...(query.workplaceType && { workplaceType: query.workplaceType }),
      ...(query.experienceLevel && { experienceLevel: query.experienceLevel }),
      ...(query.source && { source: query.source }),
      ...(query.minSalary && { salaryMax: { gte: query.minSalary } }),
      ...(query.sponsorsVisa !== undefined && { sponsorsVisa: query.sponsorsVisa }),
      ...(query.search && {
        OR: [
          { title: { contains: query.search, mode: 'insensitive' } },
          { company: { contains: query.search, mode: 'insensitive' } },
          { description: { contains: query.search, mode: 'insensitive' } },
        ],
      }),
    };

    const orderBy: Prisma.JobListingOrderByWithRelationInput =
      query.sortBy === 'postedAt'
        ? { postedAt: 'desc' }
        : query.sortBy === 'salaryMax'
          ? { salaryMax: 'desc' }
          : { matchScore: 'desc' };

    const [total, items] = await Promise.all([
      this.prisma.jobListing.count({ where }),
      this.prisma.jobListing.findMany({
        where,
        orderBy,
        skip,
        take: limit,
      }),
    ]);

    return {
      data: items,
      meta: { total, page, limit, totalPages: Math.ceil(total / limit) },
    };
  }

  async updateListingStatus(
    userId: string,
    watchlistId: string,
    listingId: string,
    action: 'save' | 'hide' | 'markSeen',
  ) {
    await this.findOne(userId, watchlistId);

    const listing = await this.prisma.jobListing.findFirst({
      where: { id: listingId, watchlistId },
    });
    if (!listing) throw new NotFoundException('Job listing not found');

    const updateData =
      action === 'save'
        ? { isSaved: !listing.isSaved }
        : action === 'hide'
          ? { isHidden: true }
          : { isSeen: true };

    return this.prisma.jobListing.update({
      where: { id: listingId },
      data: updateData,
    });
  }

  // ── Notification Preferences ──────────────────────────────────────────────

  async getNotificationPreference(userId: string) {
    const pref = await this.prisma.jobNotificationPreference.findUnique({
      where: { userId },
    });

    if (!pref) {
      // Return sensible defaults
      return {
        digestTime: '09:00',
        timezone: 'UTC',
        emailEnabled: true,
        frequency: 'DAILY',
        minNewJobs: 1,
      };
    }

    return pref;
  }

  async upsertNotificationPreference(
    userId: string,
    dto: UpsertNotificationPreferenceDto,
  ) {
    return this.prisma.jobNotificationPreference.upsert({
      where: { userId },
      create: {
        userId,
        digestTime: dto.digestTime ?? '09:00',
        timezone: dto.timezone ?? 'UTC',
        emailEnabled: dto.emailEnabled ?? true,
        digestEmail: dto.digestEmail,
        frequency: dto.frequency ?? 'DAILY',
        minNewJobs: dto.minNewJobs ?? 1,
      },
      update: {
        ...(dto.digestTime !== undefined && { digestTime: dto.digestTime }),
        ...(dto.timezone !== undefined && { timezone: dto.timezone }),
        ...(dto.emailEnabled !== undefined && { emailEnabled: dto.emailEnabled }),
        ...(dto.digestEmail !== undefined && { digestEmail: dto.digestEmail }),
        ...(dto.frequency !== undefined && { frequency: dto.frequency }),
        ...(dto.minNewJobs !== undefined && { minNewJobs: dto.minNewJobs }),
      },
    });
  }
}

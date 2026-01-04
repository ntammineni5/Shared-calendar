import { Injectable, NotFoundException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../common/prisma/prisma.service';
import { EncryptionService } from '../common/encryption/encryption.service';
import { CacheService } from '../common/cache/cache.service';
import { LoggerService } from '../common/logger/logger.service';
import { CreateBookingPageDto, UpdateBookingPageDto } from './dto/booking-page.dto';

@Injectable()
export class BookingPagesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly encryption: EncryptionService,
    private readonly cache: CacheService,
    private readonly logger: LoggerService,
  ) {}

  /**
   * Create a new booking page
   */
  async create(userId: string, dto: CreateBookingPageDto) {
    // Generate secure tokens
    const publicId = this.encryption.generateUuid();
    const secretToken = this.encryption.generateSecureToken(32);
    const secretTokenHash = await this.encryption.hash(secretToken);

    const bookingPage = await this.prisma.bookingPage.create({
      data: {
        userId,
        title: dto.title,
        description: dto.description,
        slug: dto.slug,
        publicId,
        secretTokenHash,
        settings: dto.settings || {
          duration: 30,
          bufferBefore: 0,
          bufferAfter: 0,
          minimumNotice: 240, // 4 hours
          bookingWindow: 30, // 30 days
        },
      },
    });

    // Create audit log
    await this.prisma.auditLog.create({
      data: {
        userId,
        action: 'BOOKING_PAGE_CREATED',
        metadata: { bookingPageId: bookingPage.id, title: dto.title },
      },
    });

    this.logger.log('Booking page created', { userId, bookingPageId: bookingPage.id });

    // Return the full URL with secret token (only shown once!)
    return {
      ...bookingPage,
      shareUrl: this.buildShareUrl(publicId, secretToken),
      secretToken, // IMPORTANT: Only returned on creation
    };
  }

  /**
   * Get booking page by public ID (for guests)
   */
  async getByPublicIdForGuest(publicId: string) {
    const page = await this.prisma.bookingPage.findUnique({
      where: { publicId, isActive: true },
      include: {
        user: {
          select: {
            name: true,
            headline: true,
            timezone: true,
          },
        },
      },
    });

    if (!page) {
      throw new NotFoundException('Booking page not found');
    }

    // Don't expose sensitive fields to guests
    const { secretTokenHash, userId, ...safePage } = page;

    return safePage;
  }

  /**
   * Verify secret token for booking page access
   */
  async verifySecretToken(publicId: string, secretToken: string): Promise<boolean> {
    const page = await this.prisma.bookingPage.findUnique({
      where: { publicId },
      select: { secretTokenHash: true },
    });

    if (!page) {
      return false;
    }

    return this.encryption.compare(secretToken, page.secretTokenHash);
  }

  /**
   * List booking pages for a user
   */
  async listForUser(userId: string) {
    return this.prisma.bookingPage.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        title: true,
        description: true,
        slug: true,
        publicId: true,
        isActive: true,
        settings: true,
        createdAt: true,
        updatedAt: true,
        _count: {
          select: { bookings: true },
        },
      },
    });
  }

  /**
   * Update booking page
   */
  async update(userId: string, id: string, dto: UpdateBookingPageDto) {
    const page = await this.prisma.bookingPage.findFirst({
      where: { id, userId },
    });

    if (!page) {
      throw new NotFoundException('Booking page not found');
    }

    const updated = await this.prisma.bookingPage.update({
      where: { id },
      data: dto,
    });

    await this.prisma.auditLog.create({
      data: {
        userId,
        action: 'BOOKING_PAGE_UPDATED',
        metadata: { bookingPageId: id },
      },
    });

    // Clear cache
    await this.cache.del(`booking-page:${page.publicId}`);

    return updated;
  }

  /**
   * Regenerate share link (invalidates old token)
   */
  async regenerateLink(userId: string, id: string) {
    const page = await this.prisma.bookingPage.findFirst({
      where: { id, userId },
    });

    if (!page) {
      throw new NotFoundException('Booking page not found');
    }

    // Generate new secret token
    const newSecretToken = this.encryption.generateSecureToken(32);
    const newSecretTokenHash = await this.encryption.hash(newSecretToken);

    await this.prisma.bookingPage.update({
      where: { id },
      data: { secretTokenHash: newSecretTokenHash },
    });

    await this.prisma.auditLog.create({
      data: {
        userId,
        action: 'BOOKING_PAGE_LINK_REGENERATED',
        metadata: { bookingPageId: id },
      },
    });

    this.logger.log('Booking page link regenerated', { userId, bookingPageId: id });

    return {
      shareUrl: this.buildShareUrl(page.publicId, newSecretToken),
      secretToken: newSecretToken,
    };
  }

  /**
   * Delete (deactivate) booking page
   */
  async delete(userId: string, id: string) {
    const page = await this.prisma.bookingPage.findFirst({
      where: { id, userId },
    });

    if (!page) {
      throw new NotFoundException('Booking page not found');
    }

    await this.prisma.bookingPage.update({
      where: { id },
      data: { isActive: false },
    });

    return { message: 'Booking page deactivated' };
  }

  /**
   * Build share URL
   */
  private buildShareUrl(publicId: string, secretToken: string): string {
    const baseUrl = process.env.APP_URL || 'http://localhost:3000';
    return `${baseUrl}/book/${publicId}/${secretToken}`;
  }
}

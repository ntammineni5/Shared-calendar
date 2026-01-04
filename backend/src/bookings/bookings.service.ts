import { Injectable, BadRequestException, ConflictException } from '@nestjs/common';
import { PrismaService } from '../common/prisma/prisma.service';
import { EncryptionService } from '../common/encryption/encryption.service';
import { LoggerService } from '../common/logger/logger.service';
import { MetricsService } from '../common/metrics/metrics.service';
import { AvailabilityService } from '../availability/availability.service';
import { CalendarsService } from '../calendars/calendars.service';
import { NotificationsService } from '../notifications/notifications.service';
import { CreateBookingDto } from './dto/booking.dto';

@Injectable()
export class BookingsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly encryption: EncryptionService,
    private readonly logger: LoggerService,
    private readonly metrics: MetricsService,
    private readonly availability: AvailabilityService,
    private readonly calendars: CalendarsService,
    private readonly notifications: NotificationsService,
  ) {}

  /**
   * Create a booking with double-book prevention
   */
  async create(dto: CreateBookingDto) {
    const { bookingPageId, startDateTime, endDateTime, guestName, guestEmail, idempotencyKey } = dto;

    // Check idempotency
    if (idempotencyKey) {
      const existing = await this.prisma.booking.findUnique({
        where: { idempotencyKey },
      });

      if (existing) {
        this.logger.log('Idempotent booking request', { bookingId: existing.id });
        return existing;
      }
    }

    // Get booking page
    const bookingPage = await this.prisma.bookingPage.findUnique({
      where: { id: bookingPageId, isActive: true },
      include: { user: true },
    });

    if (!bookingPage) {
      throw new BadRequestException('Booking page not found or inactive');
    }

    const hostUserId = bookingPage.userId;

    // CRITICAL: Re-check availability (double-book prevention)
    const isAvailable = await this.availability.isSlotAvailable(
      hostUserId,
      new Date(startDateTime),
      new Date(endDateTime),
    );

    if (!isAvailable) {
      this.metrics.recordBookingConflict(bookingPageId);
      throw new ConflictException('This time slot is no longer available');
    }

    // Generate cancel/reschedule tokens
    const cancelToken = this.encryption.generateSecureToken(32);
    const rescheduleToken = this.encryption.generateSecureToken(32);
    const cancelTokenHash = await this.encryption.hash(cancelToken);
    const rescheduleTokenHash = await this.encryption.hash(rescheduleToken);

    // Create booking in transaction
    const booking = await this.prisma.$transaction(async (tx) => {
      const newBooking = await tx.booking.create({
        data: {
          bookingPageId,
          hostUserId,
          guestName,
          guestEmail,
          guestPhone: dto.guestPhone,
          guestNotes: dto.guestNotes,
          guestTimezone: dto.guestTimezone || 'UTC',
          startDateTime: new Date(startDateTime),
          endDateTime: new Date(endDateTime),
          status: 'PENDING',
          cancelTokenHash,
          rescheduleTokenHash,
          idempotencyKey,
          metadata: dto.metadata || {},
        },
      });

      // Create busy interval to prevent double-booking
      await tx.busyInterval.create({
        data: {
          userId: hostUserId,
          source: 'BOOKING',
          sourceRef: newBooking.id,
          startDateTime: new Date(startDateTime),
          endDateTime: new Date(endDateTime),
          date: new Date(startDateTime).toISOString().split('T')[0],
        },
      });

      return newBooking;
    });

    this.logger.log('Booking created', {
      bookingId: booking.id,
      hostUserId,
      guestEmail,
    });

    // Create calendar event (async, don't block)
    this.createCalendarEvent(booking.id).catch((err) => {
      this.logger.error('Failed to create calendar event', {
        error: err.message,
        bookingId: booking.id,
      });
    });

    // Send notifications (async)
    this.notifications.sendBookingConfirmation(booking.id).catch((err) => {
      this.logger.error('Failed to send confirmation email', {
        error: err.message,
        bookingId: booking.id,
      });
    });

    this.metrics.recordBookingSuccess(bookingPageId);

    return {
      ...booking,
      cancelUrl: this.buildActionUrl('cancel', booking.id, cancelToken),
      rescheduleUrl: this.buildActionUrl('reschedule', booking.id, rescheduleToken),
    };
  }

  /**
   * Cancel a booking
   */
  async cancel(bookingId: string, cancelToken: string) {
    const booking = await this.prisma.booking.findUnique({
      where: { id: bookingId },
    });

    if (!booking) {
      throw new BadRequestException('Booking not found');
    }

    if (booking.status === 'CANCELLED') {
      return { message: 'Booking already cancelled' };
    }

    // Verify cancel token
    const isValid = await this.encryption.compare(cancelToken, booking.cancelTokenHash);
    if (!isValid) {
      throw new BadRequestException('Invalid cancel token');
    }

    // Update booking
    await this.prisma.booking.update({
      where: { id: bookingId },
      data: { status: 'CANCELLED' },
    });

    // Remove busy interval
    await this.prisma.busyInterval.deleteMany({
      where: { source: 'BOOKING', sourceRef: bookingId },
    });

    this.logger.log('Booking cancelled', { bookingId });
    this.metrics.recordBookingCancellation('guest_cancel');

    // Send cancellation notifications
    this.notifications.sendCancellationNotification(bookingId).catch((err) => {
      this.logger.error('Failed to send cancellation email', {
        error: err.message,
        bookingId,
      });
    });

    return { message: 'Booking cancelled successfully' };
  }

  /**
   * List bookings for host
   */
  async listForHost(userId: string, status?: string) {
    const where: any = { hostUserId: userId };
    if (status) {
      where.status = status;
    }

    return this.prisma.booking.findMany({
      where,
      orderBy: { startDateTime: 'asc' },
      include: {
        bookingPage: {
          select: { title: true },
        },
      },
    });
  }

  /**
   * Create calendar event for booking
   */
  private async createCalendarEvent(bookingId: string) {
    const booking = await this.prisma.booking.findUnique({
      where: { id: bookingId },
      include: {
        bookingPage: true,
        hostUser: true,
      },
    });

    if (!booking) return;

    try {
      const eventInfo = await this.calendars.createEvent(booking.hostUserId, {
        title: `${booking.bookingPage.title} with ${booking.guestName}`,
        description: booking.guestNotes || undefined,
        start: booking.startDateTime,
        end: booking.endDateTime,
        attendees: [{ email: booking.guestEmail, name: booking.guestName }],
      });

      // Update booking with external event ID
      await this.prisma.booking.update({
        where: { id: bookingId },
        data: {
          externalEventIds: [eventInfo],
          status: 'CONFIRMED',
        },
      });

      this.logger.log('Calendar event created', { bookingId, provider: eventInfo.provider });
    } catch (error) {
      this.logger.error('Failed to create calendar event', {
        error: error.message,
        bookingId,
      });
      // Don't throw - booking is still valid even if calendar event fails
    }
  }

  /**
   * Build action URL (cancel/reschedule)
   */
  private buildActionUrl(action: string, bookingId: string, token: string): string {
    const baseUrl = process.env.APP_URL || 'http://localhost:3000';
    return `${baseUrl}/booking/${action}/${bookingId}/${token}`;
  }
}

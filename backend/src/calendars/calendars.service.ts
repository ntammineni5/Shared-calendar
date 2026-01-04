import { Injectable, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../common/prisma/prisma.service';
import { EncryptionService } from '../common/encryption/encryption.service';
import { LoggerService } from '../common/logger/logger.service';
import { GoogleCalendarService } from './providers/google-calendar.service';
import { CalendarProvider } from '@prisma/client';

@Injectable()
export class CalendarsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly encryption: EncryptionService,
    private readonly logger: LoggerService,
    private readonly googleCalendar: GoogleCalendarService,
  ) {}

  /**
   * Connect a Google Calendar account
   */
  async connectGoogle(userId: string, authCode: string) {
    try {
      // Exchange auth code for tokens
      const tokens = await this.googleCalendar.getTokensFromCode(authCode);

      // Get user info from Google
      const userInfo = await this.googleCalendar.getUserInfo(tokens.access_token);

      // Encrypt tokens
      const accessTokenEncrypted = this.encryption.encrypt(tokens.access_token);
      const refreshTokenEncrypted = tokens.refresh_token
        ? this.encryption.encrypt(tokens.refresh_token)
        : null;

      const expiresAt = tokens.expiry_date
        ? new Date(tokens.expiry_date)
        : new Date(Date.now() + 3600 * 1000);

      // Create or update calendar account
      const account = await this.prisma.calendarAccount.upsert({
        where: {
          userId_provider_providerUserId: {
            userId,
            provider: CalendarProvider.GOOGLE,
            providerUserId: userInfo.id,
          },
        },
        create: {
          userId,
          provider: CalendarProvider.GOOGLE,
          providerUserId: userInfo.id,
          providerEmail: userInfo.email,
          accessTokenEncrypted,
          refreshTokenEncrypted,
          tokenExpiresAt: expiresAt,
          status: 'ACTIVE',
        },
        update: {
          accessTokenEncrypted,
          refreshTokenEncrypted,
          tokenExpiresAt: expiresAt,
          status: 'ACTIVE',
        },
      });

      // Fetch and store calendars
      await this.syncCalendarsForAccount(account.id);

      // Create audit log
      await this.prisma.auditLog.create({
        data: {
          userId,
          action: 'CALENDAR_CONNECTED',
          metadata: { provider: 'GOOGLE', email: userInfo.email },
        },
      });

      this.logger.log(`Google Calendar connected for user ${userId}`);

      return { success: true, accountId: account.id };
    } catch (error) {
      this.logger.error('Failed to connect Google Calendar', { error, userId });
      throw new BadRequestException('Failed to connect Google Calendar');
    }
  }

  /**
   * Disconnect a calendar account
   */
  async disconnect(userId: string, accountId: string) {
    const account = await this.prisma.calendarAccount.findFirst({
      where: { id: accountId, userId },
    });

    if (!account) {
      throw new BadRequestException('Calendar account not found');
    }

    await this.prisma.calendarAccount.delete({
      where: { id: accountId },
    });

    await this.prisma.auditLog.create({
      data: {
        userId,
        action: 'CALENDAR_DISCONNECTED',
        metadata: { provider: account.provider },
      },
    });

    return { success: true };
  }

  /**
   * List connected calendar accounts
   */
  async listAccounts(userId: string) {
    return this.prisma.calendarAccount.findMany({
      where: { userId },
      include: {
        calendars: true,
      },
    });
  }

  /**
   * Sync calendars for an account
   */
  private async syncCalendarsForAccount(accountId: string) {
    const account = await this.prisma.calendarAccount.findUnique({
      where: { id: accountId },
    });

    if (!account) {
      throw new Error('Account not found');
    }

    if (account.provider === CalendarProvider.GOOGLE) {
      const accessToken = this.encryption.decrypt(account.accessTokenEncrypted);
      const calendarList = await this.googleCalendar.listCalendars(accessToken);

      // Store calendars
      for (const cal of calendarList) {
        await this.prisma.calendar.upsert({
          where: {
            calendarAccountId_providerCalendarId: {
              calendarAccountId: accountId,
              providerCalendarId: cal.id,
            },
          },
          create: {
            calendarAccountId: accountId,
            providerCalendarId: cal.id,
            name: cal.summary,
            description: cal.description,
            isPrimary: cal.primary || false,
            isBusySource: cal.primary || false, // Default primary calendar as busy source
            color: cal.backgroundColor,
          },
          update: {
            name: cal.summary,
            description: cal.description,
            color: cal.backgroundColor,
          },
        });
      }
    }

    await this.prisma.calendarAccount.update({
      where: { id: accountId },
      data: { lastSyncAt: new Date() },
    });
  }

  /**
   * Fetch busy intervals from calendar provider
   */
  async fetchBusyIntervals(userId: string, startDate: Date, endDate: Date) {
    const accounts = await this.prisma.calendarAccount.findMany({
      where: { userId, status: 'ACTIVE' },
      include: { calendars: { where: { isBusySource: true } } },
    });

    const busyIntervals: Array<{ start: Date; end: Date }> = [];

    for (const account of accounts) {
      if (account.provider === CalendarProvider.GOOGLE) {
        const accessToken = this.encryption.decrypt(account.accessTokenEncrypted);

        for (const calendar of account.calendars) {
          const events = await this.googleCalendar.getEvents(
            accessToken,
            calendar.providerCalendarId,
            startDate,
            endDate,
          );

          for (const event of events) {
            if (event.start && event.end) {
              busyIntervals.push({
                start: new Date(event.start.dateTime || event.start.date),
                end: new Date(event.end.dateTime || event.end.date),
              });
            }
          }
        }
      }
    }

    return busyIntervals;
  }

  /**
   * Create event in user's calendar
   */
  async createEvent(userId: string, eventData: {
    title: string;
    description?: string;
    start: Date;
    end: Date;
    attendees?: Array<{ email: string; name?: string }>;
  }) {
    // Find primary calendar account
    const account = await this.prisma.calendarAccount.findFirst({
      where: { userId, status: 'ACTIVE' },
      include: { calendars: { where: { isPrimary: true } } },
    });

    if (!account) {
      throw new BadRequestException('No active calendar account found');
    }

    const primaryCalendar = account.calendars[0];
    if (!primaryCalendar) {
      throw new BadRequestException('No primary calendar found');
    }

    if (account.provider === CalendarProvider.GOOGLE) {
      const accessToken = this.encryption.decrypt(account.accessTokenEncrypted);

      const event = await this.googleCalendar.createEvent(
        accessToken,
        primaryCalendar.providerCalendarId,
        {
          summary: eventData.title,
          description: eventData.description,
          start: { dateTime: eventData.start.toISOString() },
          end: { dateTime: eventData.end.toISOString() },
          attendees: eventData.attendees?.map(a => ({ email: a.email, displayName: a.name })),
        },
      );

      return { provider: 'GOOGLE', eventId: event.id };
    }

    throw new BadRequestException('Unsupported calendar provider');
  }
}

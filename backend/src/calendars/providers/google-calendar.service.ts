import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { google } from 'googleapis';
import { LoggerService } from '../../common/logger/logger.service';
import { MetricsService } from '../../common/metrics/metrics.service';

@Injectable()
export class GoogleCalendarService {
  private oauth2Client: any;

  constructor(
    private readonly configService: ConfigService,
    private readonly logger: LoggerService,
    private readonly metrics: MetricsService,
  ) {
    this.oauth2Client = new google.auth.OAuth2(
      this.configService.get('GOOGLE_CLIENT_ID'),
      this.configService.get('GOOGLE_CLIENT_SECRET'),
      this.configService.get('GOOGLE_REDIRECT_URI'),
    );
  }

  /**
   * Generate Google OAuth authorization URL
   */
  getAuthUrl(): string {
    return this.oauth2Client.generateAuthUrl({
      access_type: 'offline',
      scope: [
        'https://www.googleapis.com/auth/calendar.readonly',
        'https://www.googleapis.com/auth/calendar.events',
        'https://www.googleapis.com/auth/userinfo.email',
        'https://www.googleapis.com/auth/userinfo.profile',
      ],
      prompt: 'consent',
    });
  }

  /**
   * Exchange authorization code for tokens
   */
  async getTokensFromCode(code: string) {
    const startTime = Date.now();
    try {
      const { tokens } = await this.oauth2Client.getToken(code);
      this.metrics.recordCalendarProviderLatency(
        'GOOGLE',
        'get_tokens',
        (Date.now() - startTime) / 1000,
      );
      return tokens;
    } catch (error) {
      this.metrics.recordCalendarProviderError('GOOGLE', 'auth_error');
      throw error;
    }
  }

  /**
   * Get user info from Google
   */
  async getUserInfo(accessToken: string) {
    const startTime = Date.now();
    try {
      this.oauth2Client.setCredentials({ access_token: accessToken });
      const oauth2 = google.oauth2({ version: 'v2', auth: this.oauth2Client });
      const { data } = await oauth2.userinfo.get();

      this.metrics.recordCalendarProviderLatency(
        'GOOGLE',
        'get_user_info',
        (Date.now() - startTime) / 1000,
      );

      return data;
    } catch (error) {
      this.metrics.recordCalendarProviderError('GOOGLE', 'user_info_error');
      throw error;
    }
  }

  /**
   * List calendars
   */
  async listCalendars(accessToken: string) {
    const startTime = Date.now();
    try {
      this.oauth2Client.setCredentials({ access_token: accessToken });
      const calendar = google.calendar({ version: 'v3', auth: this.oauth2Client });
      const { data } = await calendar.calendarList.list();

      this.metrics.recordCalendarProviderLatency(
        'GOOGLE',
        'list_calendars',
        (Date.now() - startTime) / 1000,
      );

      return data.items || [];
    } catch (error) {
      this.metrics.recordCalendarProviderError('GOOGLE', 'list_calendars_error');
      throw error;
    }
  }

  /**
   * Get events from a calendar
   */
  async getEvents(
    accessToken: string,
    calendarId: string,
    timeMin: Date,
    timeMax: Date,
  ) {
    const startTime = Date.now();
    try {
      this.oauth2Client.setCredentials({ access_token: accessToken });
      const calendar = google.calendar({ version: 'v3', auth: this.oauth2Client });

      const { data } = await calendar.events.list({
        calendarId,
        timeMin: timeMin.toISOString(),
        timeMax: timeMax.toISOString(),
        singleEvents: true,
        orderBy: 'startTime',
      });

      this.metrics.recordCalendarProviderLatency(
        'GOOGLE',
        'get_events',
        (Date.now() - startTime) / 1000,
      );

      return data.items || [];
    } catch (error) {
      this.metrics.recordCalendarProviderError('GOOGLE', 'get_events_error');
      throw error;
    }
  }

  /**
   * Create an event
   */
  async createEvent(accessToken: string, calendarId: string, eventData: any) {
    const startTime = Date.now();
    try {
      this.oauth2Client.setCredentials({ access_token: accessToken });
      const calendar = google.calendar({ version: 'v3', auth: this.oauth2Client });

      const { data } = await calendar.events.insert({
        calendarId,
        requestBody: eventData,
        sendUpdates: 'all', // Send notifications to attendees
      });

      this.metrics.recordCalendarProviderLatency(
        'GOOGLE',
        'create_event',
        (Date.now() - startTime) / 1000,
      );

      return data;
    } catch (error) {
      this.metrics.recordCalendarProviderError('GOOGLE', 'create_event_error');
      throw error;
    }
  }
}

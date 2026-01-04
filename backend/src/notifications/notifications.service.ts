import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../common/prisma/prisma.service';
import { LoggerService } from '../common/logger/logger.service';
import * as nodemailer from 'nodemailer';
import * as ics from 'ical-generator';
import { DateTime } from 'luxon';

@Injectable()
export class NotificationsService {
  private transporter: nodemailer.Transporter;

  constructor(
    private readonly configService: ConfigService,
    private readonly prisma: PrismaService,
    private readonly logger: LoggerService,
  ) {
    this.transporter = nodemailer.createTransport({
      host: this.configService.get('SMTP_HOST'),
      port: this.configService.get('SMTP_PORT', 587),
      secure: this.configService.get('SMTP_SECURE', 'false') === 'true',
      auth: {
        user: this.configService.get('SMTP_USER'),
        pass: this.configService.get('SMTP_PASSWORD'),
      },
    });
  }

  /**
   * Send booking confirmation email
   */
  async sendBookingConfirmation(bookingId: string) {
    const booking = await this.prisma.booking.findUnique({
      where: { id: bookingId },
      include: {
        bookingPage: true,
        hostUser: true,
      },
    });

    if (!booking) {
      throw new Error('Booking not found');
    }

    // Generate calendar invite
    const calendar = ics.default({
      name: booking.bookingPage.title,
    });

    calendar.createEvent({
      start: DateTime.fromJSDate(booking.startDateTime),
      end: DateTime.fromJSDate(booking.endDateTime),
      summary: `${booking.bookingPage.title} with ${booking.hostUser.name}`,
      description: booking.guestNotes || '',
      organizer: {
        name: booking.hostUser.name,
        email: booking.hostUser.email,
      },
      attendees: [
        {
          name: booking.guestName,
          email: booking.guestEmail,
          rsvp: true,
        },
      ],
    });

    const icsContent = calendar.toString();

    // Email to guest
    await this.sendEmail({
      to: booking.guestEmail,
      subject: `Confirmed: ${booking.bookingPage.title}`,
      html: this.buildConfirmationEmail(booking),
      attachments: [
        {
          filename: 'invite.ics',
          content: icsContent,
        },
      ],
    });

    // Email to host
    await this.sendEmail({
      to: booking.hostUser.email,
      subject: `New booking: ${booking.bookingPage.title} with ${booking.guestName}`,
      html: this.buildHostNotificationEmail(booking),
    });

    this.logger.log('Booking confirmation sent', { bookingId });
  }

  /**
   * Send cancellation notification
   */
  async sendCancellationNotification(bookingId: string) {
    const booking = await this.prisma.booking.findUnique({
      where: { id: bookingId },
      include: {
        bookingPage: true,
        hostUser: true,
      },
    });

    if (!booking) return;

    await this.sendEmail({
      to: booking.guestEmail,
      subject: `Cancelled: ${booking.bookingPage.title}`,
      html: this.buildCancellationEmail(booking),
    });

    await this.sendEmail({
      to: booking.hostUser.email,
      subject: `Booking cancelled: ${booking.bookingPage.title} with ${booking.guestName}`,
      html: this.buildHostCancellationEmail(booking),
    });

    this.logger.log('Cancellation notification sent', { bookingId });
  }

  /**
   * Send email
   */
  private async sendEmail(options: {
    to: string;
    subject: string;
    html: string;
    attachments?: any[];
  }) {
    try {
      await this.transporter.sendMail({
        from: {
          name: this.configService.get('SMTP_FROM_NAME', 'Booking App'),
          address: this.configService.get('SMTP_FROM_EMAIL', 'noreply@example.com'),
        },
        to: options.to,
        subject: options.subject,
        html: options.html,
        attachments: options.attachments,
      });
    } catch (error) {
      this.logger.error('Failed to send email', { error: error.message, to: options.to });
      throw error;
    }
  }

  /**
   * Build confirmation email HTML
   */
  private buildConfirmationEmail(booking: any): string {
    const startTime = DateTime.fromJSDate(booking.startDateTime).toFormat('fff');
    const endTime = DateTime.fromJSDate(booking.endDateTime).toFormat('t ZZZZ');

    return `
      <html>
        <body style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2>Your booking is confirmed! ✅</h2>
          <p>Hi ${booking.guestName},</p>
          <p>Your meeting with <strong>${booking.hostUser.name}</strong> has been confirmed.</p>

          <div style="background: #f5f5f5; padding: 20px; border-radius: 8px; margin: 20px 0;">
            <h3>${booking.bookingPage.title}</h3>
            <p><strong>When:</strong> ${startTime} - ${endTime}</p>
            ${booking.guestNotes ? `<p><strong>Your notes:</strong> ${booking.guestNotes}</p>` : ''}
          </div>

          <p>A calendar invitation is attached to this email.</p>

          <p style="color: #666; font-size: 14px;">
            Need to make changes? Contact ${booking.hostUser.email}
          </p>
        </body>
      </html>
    `;
  }

  /**
   * Build host notification email HTML
   */
  private buildHostNotificationEmail(booking: any): string {
    const startTime = DateTime.fromJSDate(booking.startDateTime).toFormat('fff');

    return `
      <html>
        <body style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2>New booking received 📅</h2>
          <p>Hi ${booking.hostUser.name},</p>
          <p>You have a new booking for <strong>${booking.bookingPage.title}</strong></p>

          <div style="background: #f5f5f5; padding: 20px; border-radius: 8px; margin: 20px 0;">
            <p><strong>Guest:</strong> ${booking.guestName} (${booking.guestEmail})</p>
            <p><strong>When:</strong> ${startTime}</p>
            ${booking.guestNotes ? `<p><strong>Notes:</strong> ${booking.guestNotes}</p>` : ''}
          </div>
        </body>
      </html>
    `;
  }

  /**
   * Build cancellation email HTML
   */
  private buildCancellationEmail(booking: any): string {
    return `
      <html>
        <body style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2>Booking cancelled</h2>
          <p>Hi ${booking.guestName},</p>
          <p>Your booking for <strong>${booking.bookingPage.title}</strong> with ${booking.hostUser.name} has been cancelled.</p>
          <p>If you'd like to reschedule, please visit the booking page again.</p>
        </body>
      </html>
    `;
  }

  /**
   * Build host cancellation email HTML
   */
  private buildHostCancellationEmail(booking: any): string {
    return `
      <html>
        <body style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2>Booking cancelled</h2>
          <p>Hi ${booking.hostUser.name},</p>
          <p>The booking for <strong>${booking.bookingPage.title}</strong> with ${booking.guestName} (${booking.guestEmail}) has been cancelled.</p>
        </body>
      </html>
    `;
  }
}

import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../common/prisma/prisma.service';
import * as nodemailer from 'nodemailer';
import { ConfigService } from '@nestjs/config';
import { JobListing, JobWatchlist } from '@prisma/client';

interface DigestData {
  user: { email: string; name: string };
  watchlists: Array<{
    watchlist: JobWatchlist;
    newJobs: JobListing[];
  }>;
}

@Injectable()
export class JobNotificationService {
  private readonly logger = new Logger(JobNotificationService.name);
  private transporter: nodemailer.Transporter;

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {
    this.transporter = nodemailer.createTransport({
      host: this.config.get('SMTP_HOST', 'localhost'),
      port: parseInt(this.config.get('SMTP_PORT', '1025')),
      secure: this.config.get('SMTP_SECURE', 'false') === 'true',
      auth: this.config.get('SMTP_USER')
        ? {
            user: this.config.get('SMTP_USER'),
            pass: this.config.get('SMTP_PASS'),
          }
        : undefined,
    });
  }

  /**
   * Send job digest to users whose scheduled time matches current time.
   * Called every minute by the scheduler.
   */
  async sendScheduledDigests(): Promise<void> {
    const now = new Date();
    const currentMinute = `${String(now.getUTCHours()).padStart(2, '0')}:${String(now.getUTCMinutes()).padStart(2, '0')}`;

    // Find all notification preferences where:
    // 1. Email is enabled
    // 2. digestTime matches current UTC time (simple approach — production should use tz-aware scheduling)
    const prefs = await this.prisma.jobNotificationPreference.findMany({
      where: {
        emailEnabled: true,
        digestTime: currentMinute,
      },
      include: {
        user: {
          select: { id: true, email: true, name: true, timezone: true },
        },
      },
    });

    if (prefs.length === 0) return;

    this.logger.log(`Sending job digests to ${prefs.length} user(s)`);

    for (const pref of prefs) {
      try {
        // Check frequency
        if (!this.shouldSendToday(pref.frequency, now)) continue;

        await this.sendDigestForUser(pref.user, pref);
      } catch (err) {
        this.logger.error(`Failed to send digest to user ${pref.userId}: ${err.message}`);
      }
    }
  }

  async sendDigestForUser(
    user: { id: string; email: string; name: string },
    pref: any,
  ): Promise<void> {
    // Get all active watchlists with new jobs
    const watchlists = await this.prisma.jobWatchlist.findMany({
      where: { userId: user.id, isActive: true },
    });

    const digestData: DigestData['watchlists'] = [];

    for (const watchlist of watchlists) {
      const newJobs = await this.prisma.jobListing.findMany({
        where: { watchlistId: watchlist.id, isNew: true, isHidden: false },
        orderBy: { matchScore: 'desc' },
        take: 20,
      });

      if (newJobs.length >= (pref.minNewJobs ?? 1)) {
        digestData.push({ watchlist, newJobs });
      }
    }

    if (digestData.length === 0) {
      this.logger.debug(`No new jobs for user ${user.id}, skipping digest`);
      return;
    }

    const totalNew = digestData.reduce((acc, d) => acc + d.newJobs.length, 0);
    const toEmail = pref.digestEmail || user.email;

    await this.transporter.sendMail({
      from: `"Job Market Watcher" <${this.config.get('SMTP_FROM', 'jobs@noreply.local')}>`,
      to: toEmail,
      subject: `🔍 ${totalNew} new job${totalNew > 1 ? 's' : ''} found for you`,
      html: this.buildDigestHtml(user.name, digestData),
      text: this.buildDigestText(user.name, digestData),
    });

    // Mark jobs as no longer "new" after digest sent
    const allListingIds = digestData.flatMap((d) => d.newJobs.map((j) => j.id));
    await this.prisma.jobListing.updateMany({
      where: { id: { in: allListingIds } },
      data: { isNew: false },
    });

    // Update lastSentAt
    await this.prisma.jobNotificationPreference.update({
      where: { userId: user.id },
      data: { lastSentAt: new Date() },
    });

    this.logger.log(`Sent digest with ${totalNew} new jobs to ${toEmail}`);
  }

  private shouldSendToday(frequency: string, now: Date): boolean {
    const day = now.getUTCDay(); // 0=Sun, 6=Sat
    if (frequency === 'WEEKDAYS') return day >= 1 && day <= 5;
    if (frequency === 'WEEKLY') return day === 1; // Monday
    return true; // DAILY
  }

  private buildDigestHtml(userName: string, watchlists: DigestData['watchlists']): string {
    const totalJobs = watchlists.reduce((acc, w) => acc + w.newJobs.length, 0);

    const watchlistSections = watchlists
      .map(({ watchlist, newJobs }) => {
        const jobRows = newJobs
          .map((job) => {
            const salary =
              job.salaryMin && job.salaryMax
                ? `$${Math.round(job.salaryMin / 1000)}k–$${Math.round(job.salaryMax / 1000)}k`
                : job.salaryMax
                  ? `Up to $${Math.round(job.salaryMax / 1000)}k`
                  : '';

            const badges: string[] = [];
            if (job.workplaceType === 'REMOTE') badges.push('🏠 Remote');
            else if (job.workplaceType === 'HYBRID') badges.push('🔄 Hybrid');
            else if (job.workplaceType === 'ONSITE') badges.push('🏢 Onsite');
            if (job.sponsorsH1b) badges.push('🌐 H1B');
            else if (job.sponsorsVisa) badges.push('🌐 Visa OK');
            if (salary) badges.push(`💰 ${salary}`);

            const matchBar = '●'.repeat(Math.round(job.matchScore / 20)).padEnd(5, '○');

            return `
            <tr style="border-bottom: 1px solid #f0f0f0;">
              <td style="padding: 12px 8px;">
                <a href="${job.url}" style="color: #4F46E5; font-weight: 600; text-decoration: none; font-size: 14px;">${job.title}</a>
                <div style="color: #6B7280; font-size: 13px; margin-top: 2px;">${job.company}${job.location ? ` · ${job.location}` : ''}</div>
                <div style="margin-top: 6px; display: flex; gap: 6px; flex-wrap: wrap;">
                  ${badges.map((b) => `<span style="background: #F3F4F6; color: #374151; padding: 2px 8px; border-radius: 12px; font-size: 11px;">${b}</span>`).join('')}
                </div>
              </td>
              <td style="padding: 12px 8px; text-align: right; white-space: nowrap;">
                <span style="color: #6B7280; font-size: 12px;" title="Match score: ${job.matchScore}/100">${matchBar}</span>
              </td>
            </tr>`;
          })
          .join('');

        return `
        <div style="margin-bottom: 32px;">
          <h2 style="color: #1F2937; font-size: 18px; margin-bottom: 4px;">${watchlist.name}</h2>
          <p style="color: #6B7280; font-size: 13px; margin-bottom: 12px;">${newJobs.length} new job${newJobs.length > 1 ? 's' : ''} found</p>
          <table style="width: 100%; border-collapse: collapse; background: #fff; border-radius: 8px; overflow: hidden; box-shadow: 0 1px 3px rgba(0,0,0,0.1);">
            ${jobRows}
          </table>
        </div>`;
      })
      .join('');

    return `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"></head>
<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; background: #F9FAFB; margin: 0; padding: 0;">
  <div style="max-width: 680px; margin: 0 auto; padding: 24px 16px;">
    <div style="background: linear-gradient(135deg, #4F46E5 0%, #7C3AED 100%); border-radius: 12px; padding: 28px; margin-bottom: 28px; color: white;">
      <h1 style="margin: 0 0 8px; font-size: 22px;">🔍 Your Job Market Update</h1>
      <p style="margin: 0; opacity: 0.85;">Hi ${userName} — we found <strong>${totalJobs} new job${totalJobs > 1 ? 's' : ''}</strong> matching your watchlists.</p>
    </div>
    ${watchlistSections}
    <div style="text-align: center; color: #9CA3AF; font-size: 12px; margin-top: 24px;">
      <p>You're receiving this because you set up job alerts. <a href="#" style="color: #4F46E5;">Manage preferences</a></p>
    </div>
  </div>
</body>
</html>`;
  }

  private buildDigestText(userName: string, watchlists: DigestData['watchlists']): string {
    const totalJobs = watchlists.reduce((acc, w) => acc + w.newJobs.length, 0);
    let text = `Hi ${userName},\n\nYour Job Market Update: ${totalJobs} new job${totalJobs > 1 ? 's' : ''} found.\n\n`;

    for (const { watchlist, newJobs } of watchlists) {
      text += `== ${watchlist.name} (${newJobs.length} new) ==\n\n`;
      for (const job of newJobs) {
        const salary =
          job.salaryMin && job.salaryMax
            ? `$${Math.round(job.salaryMin / 1000)}k–$${Math.round(job.salaryMax / 1000)}k`
            : '';
        text += `• ${job.title} @ ${job.company}`;
        if (job.location) text += ` | ${job.location}`;
        if (job.workplaceType !== 'ANY') text += ` | ${job.workplaceType}`;
        if (salary) text += ` | ${salary}`;
        if (job.sponsorsH1b) text += ` | H1B Sponsor`;
        text += `\n  ${job.url}\n\n`;
      }
    }

    return text;
  }
}

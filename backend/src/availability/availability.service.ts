import { Injectable } from '@nestjs/common';
import { PrismaService } from '../common/prisma/prisma.service';
import { CacheService } from '../common/cache/cache.service';
import { CalendarsService } from '../calendars/calendars.service';
import { MetricsService } from '../common/metrics/metrics.service';
import { LoggerService } from '../common/logger/logger.service';
import { DateTime } from 'luxon';
import { RRule } from 'rrule';
import { Weekday } from '@prisma/client';

interface TimeSlot {
  start: Date;
  end: Date;
}

interface AvailabilitySettings {
  duration: number; // minutes
  bufferBefore: number; // minutes
  bufferAfter: number; // minutes
  minimumNotice: number; // minutes
  bookingWindow: number; // days
}

@Injectable()
export class AvailabilityService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cache: CacheService,
    private readonly calendars: CalendarsService,
    private readonly metrics: MetricsService,
    private readonly logger: LoggerService,
  ) {}

  /**
   * Compute available time slots for a user
   *
   * Algorithm:
   * 1. Get working hours rules
   * 2. Get all busy intervals (calendar + manual blocks + existing bookings)
   * 3. Subtract busy intervals from working hours
   * 4. Apply buffers and constraints
   * 5. Return available slots
   */
  async computeAvailability(
    userId: string,
    startDate: Date,
    endDate: Date,
    settings: AvailabilitySettings,
  ): Promise<TimeSlot[]> {
    const startTime = Date.now();
    const cacheKey = `availability:${userId}:${startDate.toISOString()}:${endDate.toISOString()}:${JSON.stringify(settings)}`;

    // Check cache
    const cached = await this.cache.get<TimeSlot[]>(cacheKey);
    if (cached) {
      this.logger.debug('Returning cached availability', { userId });
      return cached;
    }

    try {
      // Step 1: Get working hours
      const workingHours = await this.getWorkingHours(userId, startDate, endDate);

      // Step 2: Get all busy intervals
      const busyIntervals = await this.getAllBusyIntervals(userId, startDate, endDate);

      // Step 3: Compute free intervals
      const freeIntervals = this.subtractBusyFromWorking(workingHours, busyIntervals);

      // Step 4: Apply constraints and generate slots
      const slots = this.generateSlots(
        freeIntervals,
        settings,
        DateTime.fromJSDate(new Date()),
      );

      // Cache for 5 minutes
      await this.cache.set(cacheKey, slots, 300);

      const duration = (Date.now() - startTime) / 1000;
      this.metrics.recordSlotCompute(userId, duration);

      this.logger.debug('Computed availability', {
        userId,
        slotsCount: slots.length,
        durationSeconds: duration,
      });

      return slots;
    } catch (error) {
      this.logger.error('Failed to compute availability', { error, userId });
      throw error;
    }
  }

  /**
   * Get working hours for a date range
   */
  private async getWorkingHours(
    userId: string,
    startDate: Date,
    endDate: Date,
  ): Promise<TimeSlot[]> {
    const rules = await this.prisma.availabilityRule.findMany({
      where: { userId },
    });

    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { timezone: true },
    });

    const timezone = user?.timezone || 'UTC';
    const slots: TimeSlot[] = [];

    let current = DateTime.fromJSDate(startDate, { zone: timezone }).startOf('day');
    const end = DateTime.fromJSDate(endDate, { zone: timezone });

    while (current <= end) {
      const weekday = this.getWeekdayFromDate(current);
      const dayRules = rules.filter(r => r.weekday === weekday);

      for (const rule of dayRules) {
        const [startHour, startMinute] = rule.startTime.split(':').map(Number);
        const [endHour, endMinute] = rule.endTime.split(':').map(Number);

        const slotStart = current.set({ hour: startHour, minute: startMinute, second: 0 });
        const slotEnd = current.set({ hour: endHour, minute: endMinute, second: 0 });

        slots.push({
          start: slotStart.toJSDate(),
          end: slotEnd.toJSDate(),
        });
      }

      current = current.plus({ days: 1 });
    }

    return slots;
  }

  /**
   * Get all busy intervals (calendar + manual blocks + bookings)
   */
  private async getAllBusyIntervals(
    userId: string,
    startDate: Date,
    endDate: Date,
  ): Promise<TimeSlot[]> {
    const intervals: TimeSlot[] = [];

    // 1. Calendar busy times
    const calendarBusy = await this.calendars.fetchBusyIntervals(userId, startDate, endDate);
    intervals.push(...calendarBusy);

    // 2. Manual blocks
    const manualBlocks = await this.getManualBlockIntervals(userId, startDate, endDate);
    intervals.push(...manualBlocks);

    // 3. Existing bookings
    const bookings = await this.prisma.booking.findMany({
      where: {
        hostUserId: userId,
        status: { in: ['PENDING', 'CONFIRMED'] },
        startDateTime: { lte: endDate },
        endDateTime: { gte: startDate },
      },
      select: {
        startDateTime: true,
        endDateTime: true,
      },
    });

    intervals.push(...bookings.map(b => ({ start: b.startDateTime, end: b.endDateTime })));

    return this.mergeOverlappingIntervals(intervals);
  }

  /**
   * Get intervals from manual blocks (including recurring)
   */
  private async getManualBlockIntervals(
    userId: string,
    startDate: Date,
    endDate: Date,
  ): Promise<TimeSlot[]> {
    const blocks = await this.prisma.manualBlock.findMany({
      where: {
        userId,
        isActive: true,
      },
    });

    const intervals: TimeSlot[] = [];

    for (const block of blocks) {
      if (block.recurrenceRule) {
        // Handle recurring blocks
        try {
          const rrule = RRule.fromString(block.recurrenceRule);
          const occurrences = rrule.between(startDate, endDate, true);

          for (const occurrence of occurrences) {
            const duration = block.endDateTime && block.startDateTime
              ? block.endDateTime.getTime() - block.startDateTime.getTime()
              : 3600000; // 1 hour default

            intervals.push({
              start: occurrence,
              end: new Date(occurrence.getTime() + duration),
            });
          }
        } catch (error) {
          this.logger.error('Failed to parse recurrence rule', {
            error,
            blockId: block.id,
            rule: block.recurrenceRule,
          });
        }
      } else if (block.startDateTime && block.endDateTime) {
        // One-off blocks
        if (block.endDateTime >= startDate && block.startDateTime <= endDate) {
          intervals.push({
            start: block.startDateTime,
            end: block.endDateTime,
          });
        }
      }
    }

    return intervals;
  }

  /**
   * Subtract busy intervals from working hours
   */
  private subtractBusyFromWorking(
    working: TimeSlot[],
    busy: TimeSlot[],
  ): TimeSlot[] {
    const free: TimeSlot[] = [];

    for (const workSlot of working) {
      let currentStart = workSlot.start;
      const workEnd = workSlot.end;

      // Sort busy intervals for this work slot
      const relevantBusy = busy
        .filter(b => b.end > workSlot.start && b.start < workSlot.end)
        .sort((a, b) => a.start.getTime() - b.start.getTime());

      for (const busySlot of relevantBusy) {
        if (currentStart < busySlot.start) {
          // Free slot before busy interval
          free.push({
            start: currentStart,
            end: new Date(Math.min(busySlot.start.getTime(), workEnd.getTime())),
          });
        }
        currentStart = new Date(Math.max(currentStart.getTime(), busySlot.end.getTime()));
      }

      // Remaining free time after last busy interval
      if (currentStart < workEnd) {
        free.push({ start: currentStart, end: workEnd });
      }
    }

    return free;
  }

  /**
   * Generate bookable slots from free intervals
   */
  private generateSlots(
    freeIntervals: TimeSlot[],
    settings: AvailabilitySettings,
    now: DateTime,
  ): TimeSlot[] {
    const slots: TimeSlot[] = [];
    const durationMs = settings.duration * 60 * 1000;
    const bufferBeforeMs = settings.bufferBefore * 60 * 1000;
    const bufferAfterMs = settings.bufferAfter * 60 * 1000;
    const minimumNoticeMs = settings.minimumNotice * 60 * 1000;
    const bookingWindowMs = settings.bookingWindow * 24 * 60 * 60 * 1000;

    const earliestStart = new Date(now.toMillis() + minimumNoticeMs);
    const latestEnd = new Date(now.toMillis() + bookingWindowMs);

    for (const interval of freeIntervals) {
      let slotStart = new Date(interval.start.getTime() + bufferBeforeMs);
      const intervalEnd = new Date(interval.end.getTime() - bufferAfterMs);

      while (slotStart.getTime() + durationMs <= intervalEnd.getTime()) {
        const slotEnd = new Date(slotStart.getTime() + durationMs);

        // Apply minimum notice and booking window
        if (slotStart >= earliestStart && slotEnd <= latestEnd) {
          slots.push({ start: slotStart, end: slotEnd });
        }

        // Move to next slot (typically every 15 minutes)
        slotStart = new Date(slotStart.getTime() + 15 * 60 * 1000);
      }
    }

    return slots;
  }

  /**
   * Merge overlapping intervals
   */
  private mergeOverlappingIntervals(intervals: TimeSlot[]): TimeSlot[] {
    if (intervals.length === 0) return [];

    const sorted = intervals.sort((a, b) => a.start.getTime() - b.start.getTime());
    const merged: TimeSlot[] = [sorted[0]];

    for (let i = 1; i < sorted.length; i++) {
      const last = merged[merged.length - 1];
      const current = sorted[i];

      if (current.start <= last.end) {
        // Overlapping - merge
        last.end = new Date(Math.max(last.end.getTime(), current.end.getTime()));
      } else {
        merged.push(current);
      }
    }

    return merged;
  }

  /**
   * Convert DateTime to Prisma Weekday enum
   */
  private getWeekdayFromDate(date: DateTime): Weekday {
    const weekdayMap: Record<number, Weekday> = {
      1: Weekday.MONDAY,
      2: Weekday.TUESDAY,
      3: Weekday.WEDNESDAY,
      4: Weekday.THURSDAY,
      5: Weekday.FRIDAY,
      6: Weekday.SATURDAY,
      7: Weekday.SUNDAY,
    };
    return weekdayMap[date.weekday];
  }

  /**
   * Check if a specific time slot is available
   */
  async isSlotAvailable(
    userId: string,
    start: Date,
    end: Date,
  ): Promise<boolean> {
    const busyIntervals = await this.getAllBusyIntervals(userId, start, end);

    for (const busy of busyIntervals) {
      if (!(end <= busy.start || start >= busy.end)) {
        // Overlaps with busy interval
        return false;
      }
    }

    return true;
  }
}

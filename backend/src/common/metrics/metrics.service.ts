import { Injectable } from '@nestjs/common';
import { Counter, Histogram, Registry, register } from 'prom-client';

/**
 * Prometheus metrics service
 * Tracks key business and performance metrics
 */
@Injectable()
export class MetricsService {
  private readonly registry: Registry;

  // Booking metrics
  private readonly bookingSuccessCounter: Counter;
  private readonly bookingConflictCounter: Counter;
  private readonly bookingCancellationCounter: Counter;

  // Availability metrics
  private readonly slotComputeHistogram: Histogram;

  // Calendar provider metrics
  private readonly calendarProviderLatencyHistogram: Histogram;
  private readonly calendarProviderErrorCounter: Counter;

  constructor() {
    this.registry = register;

    // Booking success rate
    this.bookingSuccessCounter = new Counter({
      name: 'booking_success_total',
      help: 'Total number of successful bookings',
      labelNames: ['booking_page_id'],
      registers: [this.registry],
    });

    // Booking conflict rate
    this.bookingConflictCounter = new Counter({
      name: 'booking_conflict_total',
      help: 'Total number of booking conflicts detected',
      labelNames: ['booking_page_id'],
      registers: [this.registry],
    });

    // Booking cancellations
    this.bookingCancellationCounter = new Counter({
      name: 'booking_cancellation_total',
      help: 'Total number of booking cancellations',
      labelNames: ['reason'],
      registers: [this.registry],
    });

    // Slot computation latency
    this.slotComputeHistogram = new Histogram({
      name: 'slot_compute_duration_seconds',
      help: 'Duration of slot computation in seconds',
      labelNames: ['user_id'],
      buckets: [0.01, 0.05, 0.1, 0.3, 0.5, 1, 2, 5],
      registers: [this.registry],
    });

    // Calendar provider latency
    this.calendarProviderLatencyHistogram = new Histogram({
      name: 'calendar_provider_latency_seconds',
      help: 'Calendar provider API latency in seconds',
      labelNames: ['provider', 'operation'],
      buckets: [0.1, 0.3, 0.5, 1, 2, 5, 10],
      registers: [this.registry],
    });

    // Calendar provider errors
    this.calendarProviderErrorCounter = new Counter({
      name: 'calendar_provider_error_total',
      help: 'Total calendar provider errors',
      labelNames: ['provider', 'error_type'],
      registers: [this.registry],
    });
  }

  // Booking metrics
  recordBookingSuccess(bookingPageId: string) {
    this.bookingSuccessCounter.inc({ booking_page_id: bookingPageId });
  }

  recordBookingConflict(bookingPageId: string) {
    this.bookingConflictCounter.inc({ booking_page_id: bookingPageId });
  }

  recordBookingCancellation(reason: string) {
    this.bookingCancellationCounter.inc({ reason });
  }

  // Availability metrics
  recordSlotCompute(userId: string, durationSeconds: number) {
    this.slotComputeHistogram.observe({ user_id: userId }, durationSeconds);
  }

  // Calendar provider metrics
  recordCalendarProviderLatency(provider: string, operation: string, durationSeconds: number) {
    this.calendarProviderLatencyHistogram.observe(
      { provider, operation },
      durationSeconds,
    );
  }

  recordCalendarProviderError(provider: string, errorType: string) {
    this.calendarProviderErrorCounter.inc({ provider, error_type: errorType });
  }

  // Get all metrics
  async getMetrics(): Promise<string> {
    return this.registry.metrics();
  }
}

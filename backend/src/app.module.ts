import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ThrottlerModule } from '@nestjs/throttler';
import { ScheduleModule } from '@nestjs/schedule';

// Core modules
import { PrismaModule } from './common/prisma/prisma.module';
import { LoggerModule } from './common/logger/logger.module';
import { CacheModule } from './common/cache/cache.module';
import { EncryptionModule } from './common/encryption/encryption.module';
import { MetricsModule } from './common/metrics/metrics.module';

// Feature modules
import { AuthModule } from './auth/auth.module';
import { UsersModule } from './users/users.module';
import { CalendarsModule } from './calendars/calendars.module';
import { AvailabilityModule } from './availability/availability.module';
import { BookingPagesModule } from './booking-pages/booking-pages.module';
import { BookingsModule } from './bookings/bookings.module';
import { ManualBlocksModule } from './manual-blocks/manual-blocks.module';
import { NotificationsModule } from './notifications/notifications.module';
import { PublicModule } from './public/public.module';
import { HealthModule } from './health/health.module';
import { JobWatcherModule } from './job-watcher/job-watcher.module';

@Module({
  imports: [
    // Configuration
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env.local', '.env'],
    }),

    // Rate limiting
    ThrottlerModule.forRoot([
      {
        ttl: parseInt(process.env.RATE_LIMIT_TTL || '60', 10),
        limit: parseInt(process.env.RATE_LIMIT_MAX || '100', 10),
      },
    ]),

    // Scheduling (for background jobs)
    ScheduleModule.forRoot(),

    // Common modules
    PrismaModule,
    LoggerModule,
    CacheModule,
    EncryptionModule,
    MetricsModule,

    // Feature modules
    AuthModule,
    UsersModule,
    CalendarsModule,
    AvailabilityModule,
    BookingPagesModule,
    BookingsModule,
    ManualBlocksModule,
    NotificationsModule,
    PublicModule,
    HealthModule,
    JobWatcherModule,
  ],
})
export class AppModule {}

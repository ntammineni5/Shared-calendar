import { Module } from '@nestjs/common';
import { PublicController } from './public.controller';
import { BookingPagesModule } from '../booking-pages/booking-pages.module';
import { AvailabilityModule } from '../availability/availability.module';
import { BookingsModule } from '../bookings/bookings.module';

@Module({
  imports: [BookingPagesModule, AvailabilityModule, BookingsModule],
  controllers: [PublicController],
})
export class PublicModule {}

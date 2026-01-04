import { Module } from '@nestjs/common';
import { BookingPagesService } from './booking-pages.service';
import { BookingPagesController } from './booking-pages.controller';

@Module({
  providers: [BookingPagesService],
  controllers: [BookingPagesController],
  exports: [BookingPagesService],
})
export class BookingPagesModule {}

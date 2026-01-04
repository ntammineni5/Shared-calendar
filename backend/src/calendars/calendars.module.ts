import { Module } from '@nestjs/common';
import { CalendarsService } from './calendars.service';
import { CalendarsController } from './calendars.controller';
import { GoogleCalendarService } from './providers/google-calendar.service';

@Module({
  providers: [CalendarsService, GoogleCalendarService],
  controllers: [CalendarsController],
  exports: [CalendarsService],
})
export class CalendarsModule {}

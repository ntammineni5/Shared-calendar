import { Controller, Get, Post, Param, Query, Body, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { ThrottlerGuard } from '@nestjs/throttler';
import { Public } from '../auth/decorators/public.decorator';
import { BookingPagesService } from '../booking-pages/booking-pages.service';
import { AvailabilityService } from '../availability/availability.service';
import { BookingsService } from '../bookings/bookings.service';
import { CreateBookingDto } from '../bookings/dto/booking.dto';

@ApiTags('public')
@Public()
@UseGuards(ThrottlerGuard)
@Controller('public')
export class PublicController {
  constructor(
    private readonly bookingPages: BookingPagesService,
    private readonly availability: AvailabilityService,
    private readonly bookings: BookingsService,
  ) {}

  @Get('booking-pages/:publicId')
  @ApiOperation({ summary: 'Get booking page by public ID (guest view)' })
  async getBookingPage(@Param('publicId') publicId: string) {
    return this.bookingPages.getByPublicIdForGuest(publicId);
  }

  @Post('availability/query')
  @ApiOperation({ summary: 'Query available slots for a booking page' })
  async queryAvailability(
    @Body('publicId') publicId: string,
    @Body('startDate') startDate: string,
    @Body('endDate') endDate: string,
  ) {
    // Get booking page
    const page = await this.bookingPages.getByPublicIdForGuest(publicId);

    // Extract settings
    const settings = page.settings as any;

    // Compute availability
    const slots = await this.availability.computeAvailability(
      page.user.id,
      new Date(startDate),
      new Date(endDate),
      {
        duration: settings.duration || 30,
        bufferBefore: settings.bufferBefore || 0,
        bufferAfter: settings.bufferAfter || 0,
        minimumNotice: settings.minimumNotice || 240,
        bookingWindow: settings.bookingWindow || 30,
      },
    );

    return { slots };
  }

  @Post('bookings')
  @ApiOperation({ summary: 'Create a booking (guest)' })
  async createBooking(@Body() dto: CreateBookingDto) {
    return this.bookings.create(dto);
  }

  @Post('bookings/:id/cancel')
  @ApiOperation({ summary: 'Cancel a booking (guest)' })
  async cancelBooking(
    @Param('id') id: string,
    @Body('cancelToken') cancelToken: string,
  ) {
    return this.bookings.cancel(id, cancelToken);
  }
}

import { Controller, Get, Post, Put, Delete, Body, Param, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { BookingPagesService } from './booking-pages.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { CreateBookingPageDto, UpdateBookingPageDto } from './dto/booking-page.dto';

@ApiTags('booking-pages')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('booking-pages')
export class BookingPagesController {
  constructor(private readonly bookingPagesService: BookingPagesService) {}

  @Post()
  @ApiOperation({ summary: 'Create a booking page' })
  async create(@CurrentUser() user: any, @Body() dto: CreateBookingPageDto) {
    return this.bookingPagesService.create(user.id, dto);
  }

  @Get()
  @ApiOperation({ summary: 'List booking pages' })
  async list(@CurrentUser() user: any) {
    return this.bookingPagesService.listForUser(user.id);
  }

  @Put(':id')
  @ApiOperation({ summary: 'Update booking page' })
  async update(
    @CurrentUser() user: any,
    @Param('id') id: string,
    @Body() dto: UpdateBookingPageDto,
  ) {
    return this.bookingPagesService.update(user.id, id, dto);
  }

  @Post(':id/regenerate-link')
  @ApiOperation({ summary: 'Regenerate booking page share link' })
  async regenerateLink(@CurrentUser() user: any, @Param('id') id: string) {
    return this.bookingPagesService.regenerateLink(user.id, id);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete (deactivate) booking page' })
  async delete(@CurrentUser() user: any, @Param('id') id: string) {
    return this.bookingPagesService.delete(user.id, id);
  }
}

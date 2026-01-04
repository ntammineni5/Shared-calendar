import { Controller, Post, Delete, Get, Body, Param, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { CalendarsService } from './calendars.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { GoogleCalendarService } from './providers/google-calendar.service';

@ApiTags('calendars')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('calendar')
export class CalendarsController {
  constructor(
    private readonly calendarsService: CalendarsService,
    private readonly googleCalendar: GoogleCalendarService,
  ) {}

  @Get('google/auth-url')
  @ApiOperation({ summary: 'Get Google OAuth authorization URL' })
  getGoogleAuthUrl() {
    return { url: this.googleCalendar.getAuthUrl() };
  }

  @Post('connect/google')
  @ApiOperation({ summary: 'Connect Google Calendar' })
  async connectGoogle(
    @CurrentUser() user: any,
    @Body('authCode') authCode: string,
  ) {
    return this.calendarsService.connectGoogle(user.id, authCode);
  }

  @Delete('disconnect/:accountId')
  @ApiOperation({ summary: 'Disconnect calendar account' })
  async disconnect(@CurrentUser() user: any, @Param('accountId') accountId: string) {
    return this.calendarsService.disconnect(user.id, accountId);
  }

  @Get('accounts')
  @ApiOperation({ summary: 'List connected calendar accounts' })
  async listAccounts(@CurrentUser() user: any) {
    return this.calendarsService.listAccounts(user.id);
  }
}

import { Controller, Get, Post, Put, Delete, Body, Param, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { AvailabilityService } from './availability.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { PrismaService } from '../common/prisma/prisma.service';
import { CreateAvailabilityRuleDto } from './dto/availability.dto';

@ApiTags('availability')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('availability-rules')
export class AvailabilityController {
  constructor(
    private readonly availabilityService: AvailabilityService,
    private readonly prisma: PrismaService,
  ) {}

  @Get()
  @ApiOperation({ summary: 'Get availability rules' })
  async getRules(@CurrentUser() user: any) {
    return this.prisma.availabilityRule.findMany({
      where: { userId: user.id },
      orderBy: [{ weekday: 'asc' }, { startTime: 'asc' }],
    });
  }

  @Post()
  @ApiOperation({ summary: 'Create availability rule' })
  async createRule(@CurrentUser() user: any, @Body() dto: CreateAvailabilityRuleDto) {
    return this.prisma.availabilityRule.create({
      data: {
        userId: user.id,
        ...dto,
      },
    });
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete availability rule' })
  async deleteRule(@CurrentUser() user: any, @Param('id') id: string) {
    return this.prisma.availabilityRule.delete({
      where: { id, userId: user.id },
    });
  }
}

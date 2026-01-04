import { Controller, Get, Post, Put, Delete, Body, Param, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { ManualBlocksService } from './manual-blocks.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { CreateManualBlockDto, UpdateManualBlockDto } from './dto/manual-block.dto';

@ApiTags('manual-blocks')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('manual-blocks')
export class ManualBlocksController {
  constructor(private readonly manualBlocksService: ManualBlocksService) {}

  @Post()
  @ApiOperation({ summary: 'Create manual block' })
  async create(@CurrentUser() user: any, @Body() dto: CreateManualBlockDto) {
    return this.manualBlocksService.create(user.id, dto);
  }

  @Get()
  @ApiOperation({ summary: 'List manual blocks' })
  async list(@CurrentUser() user: any) {
    return this.manualBlocksService.list(user.id);
  }

  @Put(':id')
  @ApiOperation({ summary: 'Update manual block' })
  async update(
    @CurrentUser() user: any,
    @Param('id') id: string,
    @Body() dto: UpdateManualBlockDto,
  ) {
    return this.manualBlocksService.update(user.id, id, dto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete manual block' })
  async delete(@CurrentUser() user: any, @Param('id') id: string) {
    return this.manualBlocksService.delete(user.id, id);
  }
}

import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../common/prisma/prisma.service';
import { LoggerService } from '../common/logger/logger.service';
import { CreateManualBlockDto, UpdateManualBlockDto } from './dto/manual-block.dto';

@Injectable()
export class ManualBlocksService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly logger: LoggerService,
  ) {}

  /**
   * Create a manual block
   */
  async create(userId: string, dto: CreateManualBlockDto) {
    const block = await this.prisma.manualBlock.create({
      data: {
        userId,
        ...dto,
      },
    });

    await this.prisma.auditLog.create({
      data: {
        userId,
        action: 'MANUAL_BLOCK_CREATED',
        metadata: { blockId: block.id, title: dto.title },
      },
    });

    this.logger.log('Manual block created', { userId, blockId: block.id });

    return block;
  }

  /**
   * List manual blocks for user
   */
  async list(userId: string) {
    return this.prisma.manualBlock.findMany({
      where: { userId, isActive: true },
      orderBy: { createdAt: 'desc' },
    });
  }

  /**
   * Update manual block
   */
  async update(userId: string, id: string, dto: UpdateManualBlockDto) {
    const block = await this.prisma.manualBlock.findFirst({
      where: { id, userId },
    });

    if (!block) {
      throw new NotFoundException('Manual block not found');
    }

    const updated = await this.prisma.manualBlock.update({
      where: { id },
      data: dto,
    });

    await this.prisma.auditLog.create({
      data: {
        userId,
        action: 'MANUAL_BLOCK_UPDATED',
        metadata: { blockId: id },
      },
    });

    return updated;
  }

  /**
   * Delete manual block
   */
  async delete(userId: string, id: string) {
    const block = await this.prisma.manualBlock.findFirst({
      where: { id, userId },
    });

    if (!block) {
      throw new NotFoundException('Manual block not found');
    }

    await this.prisma.manualBlock.delete({
      where: { id },
    });

    await this.prisma.auditLog.create({
      data: {
        userId,
        action: 'MANUAL_BLOCK_DELETED',
        metadata: { blockId: id },
      },
    });

    return { message: 'Manual block deleted' };
  }
}

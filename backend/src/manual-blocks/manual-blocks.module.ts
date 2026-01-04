import { Module } from '@nestjs/common';
import { ManualBlocksService } from './manual-blocks.service';
import { ManualBlocksController } from './manual-blocks.controller';

@Module({
  providers: [ManualBlocksService],
  controllers: [ManualBlocksController],
  exports: [ManualBlocksService],
})
export class ManualBlocksModule {}

import { Module } from '@nestjs/common';
import { GrowthService } from './growth.service.js';
import { MetricsController } from './metrics.controller.js';
import { MetricsService } from './metrics.service.js';

/** Indicateurs du back-office (H7) et tableaux de bord (H11b). */
@Module({
  controllers: [MetricsController],
  providers: [MetricsService, GrowthService],
  exports: [GrowthService],
})
export class MetricsModule {}

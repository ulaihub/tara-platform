import { Module } from '@nestjs/common';
import { AdminAgenciesController } from './agencies.controller.js';
import { AgenciesService } from './agencies.service.js';

@Module({
  controllers: [AdminAgenciesController],
  providers: [AgenciesService],
  exports: [AgenciesService],
})
export class AgenciesModule {}

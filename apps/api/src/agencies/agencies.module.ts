import { Module } from '@nestjs/common';
import { AdminAgenciesController } from './agencies.controller.js';
import { AgenciesService } from './agencies.service.js';
import { AgencyPapersService } from './agency-papers.service.js';
import { AgencyPortalController } from './agency-portal.controller.js';
import { AgencyPortalService } from './agency-portal.service.js';

@Module({
  controllers: [AdminAgenciesController, AgencyPortalController],
  providers: [AgenciesService, AgencyPortalService, AgencyPapersService],
  exports: [AgenciesService],
})
export class AgenciesModule {}

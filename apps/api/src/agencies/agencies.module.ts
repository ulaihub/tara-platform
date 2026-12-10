import { Module } from '@nestjs/common';
import { MetricsModule } from '../metrics/metrics.module.js';
import { FinanceModule } from '../finance/finance.module.js';
import { AgencyAccountService } from './agency-account.service.js';
import { AdminAgenciesController } from './agencies.controller.js';
import { AgenciesService } from './agencies.service.js';
import { AgencyPapersService } from './agency-papers.service.js';
import { AgencyPortalController } from './agency-portal.controller.js';
import { AgencyRidersService } from './agency-riders.service.js';
import { AgencyBalanceAlertService } from './agency-balance-alert.service.js';
import { AgencyPortalService } from './agency-portal.service.js';

@Module({
  imports: [FinanceModule, MetricsModule],
  controllers: [AdminAgenciesController, AgencyPortalController],
  providers: [
    AgenciesService,
    AgencyPortalService,
    AgencyPapersService,
    AgencyAccountService,
    AgencyRidersService,
    AgencyBalanceAlertService,
  ],
  exports: [AgenciesService],
})
export class AgenciesModule {}

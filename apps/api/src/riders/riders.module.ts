import { Module } from '@nestjs/common';
import { AgenciesModule } from '../agencies/agencies.module.js';
import { KycExpiryService } from './kyc-expiry.service.js';
import { AdminRidersController, RidersController } from './riders.controller.js';
import { RiderReliabilityService } from './rider-reliability.service.js';
import { RidersService } from './riders.service.js';

@Module({
  imports: [AgenciesModule],
  controllers: [RidersController, AdminRidersController],
  providers: [RidersService, KycExpiryService, RiderReliabilityService],
  exports: [RidersService],
})
export class RidersModule {}

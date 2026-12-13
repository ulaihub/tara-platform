import { Global, Module } from '@nestjs/common';
import { ENV } from '../config/config.module.js';
import type { Env } from '../config/env.js';
import { DeviceIntegrityController } from './device-integrity.controller.js';
import { DeviceIntegrityService } from './device-integrity.service.js';
import {
  FakePlayIntegrityVerifier,
  GooglePlayIntegrityVerifier,
  PLAY_INTEGRITY_VERIFIER,
  type PlayIntegrityVerifier,
} from './play-integrity.verifier.js';

@Global()
@Module({
  controllers: [DeviceIntegrityController],
  providers: [
    DeviceIntegrityService,
    {
      provide: PLAY_INTEGRITY_VERIFIER,
      inject: [ENV],
      useFactory: (env: Env): PlayIntegrityVerifier => {
        const account = env.PLAY_INTEGRITY_SERVICE_ACCOUNT_BASE64 ?? env.FCM_SERVICE_ACCOUNT_BASE64;
        return env.PLAY_INTEGRITY_PROVIDER === 'google' && account
          ? new GooglePlayIntegrityVerifier(account)
          : new FakePlayIntegrityVerifier();
      },
    },
  ],
  exports: [DeviceIntegrityService],
})
export class DeviceIntegrityModule {}

import { Global, Module } from '@nestjs/common';
import { CallsController } from './calls.controller.js';
import { CallsService } from './calls.service.js';

@Global()
@Module({ controllers: [CallsController], providers: [CallsService], exports: [CallsService] })
export class CallsModule {}

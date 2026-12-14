import { Global, Module } from '@nestjs/common';
import { CallsController } from './calls.controller.js';
import { CallsService } from './calls.service.js';
import { RecipientCallsController } from './recipient-calls.controller.js';

@Global()
@Module({
  controllers: [CallsController, RecipientCallsController],
  providers: [CallsService],
  exports: [CallsService],
})
export class CallsModule {}

import { Controller, Get, HttpCode, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { z } from 'zod';
import type { AuthUser } from '../auth/auth.types.js';
import { CurrentUser } from '../auth/decorators.js';
import { ApiZodBody, ApiZodResponse, ValidBody } from '../common/validation/zod.js';
import { CallDto, CallSessionDto, EndCallBody, OrderCallsDto } from './calls.schemas.js';
import { CallsService } from './calls.service.js';

@ApiTags('Appels')
@ApiBearerAuth()
@Controller()
export class CallsController {
  constructor(private readonly calls: CallsService) {}

  /** Appeler l'autre personne de la course (expéditeur ↔ livreur), par internet. */
  @Post('orders/:id/calls')
  @HttpCode(201)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @ApiZodResponse(CallSessionDto)
  start(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<z.output<typeof CallSessionDto>> {
    return this.calls.start(user, id);
  }

  /** Trace des appels de la course (sans la voix, jamais enregistrée). */
  @Get('orders/:id/calls')
  @ApiZodResponse(OrderCallsDto)
  list(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<z.output<typeof OrderCallsDto>> {
    return this.calls.list(user, id);
  }

  /** Un appel (ouvert depuis la notification d'appel). */
  @Get('calls/:id')
  @ApiZodResponse(CallSessionDto)
  get(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<z.output<typeof CallSessionDto>> {
    return this.calls.get(user, id);
  }

  /** Décrocher (personne appelée, dans les 30 s). */
  @Post('calls/:id/answer')
  @HttpCode(200)
  @ApiZodResponse(CallSessionDto)
  answer(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<z.output<typeof CallSessionDto>> {
    return this.calls.answer(user, id);
  }

  /** Refuser l'appel. */
  @Post('calls/:id/decline')
  @HttpCode(200)
  @ApiZodResponse(CallDto)
  decline(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<z.output<typeof CallDto>> {
    return this.calls.decline(user, id);
  }

  /** Raccrocher (ou signaler une connexion impossible, `reason: failed`). */
  @Post('calls/:id/end')
  @HttpCode(200)
  @ApiZodBody(EndCallBody)
  @ApiZodResponse(CallDto)
  end(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @ValidBody(EndCallBody) body: z.output<typeof EndCallBody>,
  ): Promise<z.output<typeof CallDto>> {
    return this.calls.end(user, id, body.reason);
  }
}

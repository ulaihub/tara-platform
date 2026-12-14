import { Controller, Get, HttpCode, Param, ParseUUIDPipe, Post, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { z } from 'zod';
import { Public } from '../auth/decorators.js';
import { AppError } from '../common/errors/app-error.js';
import { ApiZodBody, ApiZodResponse, ValidBody } from '../common/validation/zod.js';
import {
  CallDto,
  CallSessionDto,
  EndCallBody,
  RecipientCallPollDto,
  RecipientSignalBody,
} from './calls.schemas.js';
import { CallsService } from './calls.service.js';

const TrackingToken = z.string().regex(/^[A-Za-z0-9_-]{16,64}$/);

function checked(token: string): string {
  if (!TrackingToken.safeParse(token).success) throw AppError.notFound('ORDER_NOT_FOUND');
  return token;
}

/**
 * Appels gratuits du destinataire (A2), depuis la page de suivi, sans compte : l'accès tient
 * au lien de suivi et ne vaut que pendant la course. Le code de livraison n'y figure jamais.
 */
@ApiTags('Public')
@Public()
@Throttle({ default: { limit: 240, ttl: 60_000 } })
@Controller('public/tracking/:token/calls')
export class RecipientCallsController {
  constructor(private readonly calls: CallsService) {}

  /** Relu toutes les 3 s : appel en cours et messages WebRTC arrivés depuis `after`. */
  @Get()
  @ApiZodResponse(RecipientCallPollDto)
  poll(
    @Param('token') token: string,
    @Query('after') after?: string,
  ): Promise<z.output<typeof RecipientCallPollDto>> {
    const from = Number.parseInt(after ?? '0', 10);
    return this.calls.poll(checked(token), Number.isFinite(from) ? from : 0);
  }

  /** Le destinataire appelle son livreur. */
  @Post()
  @HttpCode(201)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @ApiZodResponse(CallSessionDto)
  start(@Param('token') token: string): Promise<z.output<typeof CallSessionDto>> {
    return this.calls.startAsRecipient(checked(token));
  }

  @Post(':id/answer')
  @HttpCode(200)
  @ApiZodResponse(CallSessionDto)
  answer(
    @Param('token') token: string,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<z.output<typeof CallSessionDto>> {
    return this.calls.answerAsRecipient(checked(token), id);
  }

  @Post(':id/decline')
  @HttpCode(200)
  @ApiZodResponse(CallDto)
  decline(
    @Param('token') token: string,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<z.output<typeof CallDto>> {
    return this.calls.declineAsRecipient(checked(token), id);
  }

  @Post(':id/end')
  @HttpCode(200)
  @ApiZodBody(EndCallBody)
  @ApiZodResponse(CallDto)
  end(
    @Param('token') token: string,
    @Param('id', ParseUUIDPipe) id: string,
    @ValidBody(EndCallBody) body: z.output<typeof EndCallBody>,
  ): Promise<z.output<typeof CallDto>> {
    return this.calls.endAsRecipient(checked(token), id, body.reason);
  }

  /** Message WebRTC vers le livreur (événement temps réel `call.signal`). */
  @Post(':id/signal')
  @HttpCode(204)
  @Throttle({ default: { limit: 120, ttl: 60_000 } })
  @ApiZodBody(RecipientSignalBody)
  async signal(
    @Param('token') token: string,
    @Param('id', ParseUUIDPipe) id: string,
    @ValidBody(RecipientSignalBody) body: z.output<typeof RecipientSignalBody>,
  ): Promise<void> {
    await this.calls.signalAsRecipient(checked(token), { ...body, callId: id });
  }
}

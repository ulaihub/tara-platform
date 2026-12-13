import { Controller, Get, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { z } from 'zod';
import type { AuthUser } from '../auth/auth.types.js';
import { CurrentUser } from '../auth/decorators.js';
import { ApiZodBody, ApiZodResponse, ValidBody } from '../common/validation/zod.js';
import { DeviceCheckBody, DeviceCheckDto, DeviceNonceDto } from './device-integrity.schemas.js';
import { DeviceIntegrityService } from './device-integrity.service.js';

type Out<T extends z.ZodType> = Promise<z.input<T>>;

/** Protections du téléphone (L10) : preuve à usage unique, puis contrôle noté. */
@ApiTags('Mon compte')
@ApiBearerAuth()
@Controller('me/device-integrity')
export class DeviceIntegrityController {
  constructor(private readonly integrity: DeviceIntegrityService) {}

  /** Preuve à usage unique à donner à Google Play Integrity ; null : contrôle coupé. */
  @Get('nonce')
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @ApiZodResponse(DeviceNonceDto)
  async nonce(@CurrentUser() user: AuthUser): Out<typeof DeviceNonceDto> {
    return { nonce: await this.integrity.nonce(user.id) };
  }

  /**
   * Contrôle de l'app expéditeur à l'ouverture : seulement noté, jamais bloquant. Le livreur
   * joint sa preuve au passage en ligne (`PUT /rider/presence`).
   */
  @Post('check')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @ApiZodBody(DeviceCheckBody)
  @ApiZodResponse(DeviceCheckDto)
  async check(
    @CurrentUser() user: AuthUser,
    @ValidBody(DeviceCheckBody) body: z.output<typeof DeviceCheckBody>,
  ): Out<typeof DeviceCheckDto> {
    const { app, ...proof } = body;
    return { verdict: await this.integrity.check(user.id, app, proof) };
  }
}

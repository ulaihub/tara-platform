import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Ip,
  Post,
  Put,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBody, ApiConsumes, ApiHeader, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { z } from 'zod';
import { OtpChallengeDto } from '../auth/auth.schemas.js';
import { Public } from '../auth/decorators.js';
import { AppError } from '../common/errors/app-error.js';
import { pageSchema } from '../common/pagination.js';
import {
  ApiZodBody,
  ApiZodQuery,
  ApiZodResponse,
  ValidBody,
  ValidQuery,
  ZodValidationPipe,
} from '../common/validation/zod.js';
import { toPaymentDto } from '../finance/finance.controller.js';
import { PaymentDto, PayoutDto, WalletLineDto } from '../finance/finance.schemas.js';
import {
  AgencyAccountDto,
  AgencyHistoryQuery,
  AgencyPayoutPhoneBody,
  AgencyPinBody,
  AgencyTopUpBody,
  AgencyWithdrawBody,
  AgencyDocumentDto,
  PortalAgencyDto,
  PortalCodeBody,
  PortalRegisterBody,
  PortalSessionBody,
  PortalSessionDto,
  UploadAgencyDocumentBody,
} from './agencies.schemas.js';
import { AgencyAccountService } from './agency-account.service.js';
import { AgencyPortalService } from './agency-portal.service.js';

/** En-tête de la session de la page agence (jamais un jeton de l'app). */
const SESSION_HEADER = 'x-agency-session';

/**
 * Page « Devenir agence partenaire » (H11-1b), sans compte : code SMS au responsable,
 * inscription de l'agence et dépôt des pièces. Appelée par la page web (apps/tracking).
 */
@ApiTags('Public · agences partenaires')
@Public()
@Throttle({ default: { limit: 30, ttl: 60_000 } })
@ApiHeader({ name: SESSION_HEADER, required: false })
@Controller('public/agency-portal')
export class AgencyPortalController {
  constructor(
    private readonly portal: AgencyPortalService,
    private readonly account: AgencyAccountService,
  ) {}

  /** Code à 6 chiffres envoyé par SMS au numéro du responsable. */
  @Post('code')
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @ApiZodBody(PortalCodeBody)
  @ApiZodResponse(OtpChallengeDto, HttpStatus.CREATED)
  requestCode(
    @ValidBody(PortalCodeBody) body: z.output<typeof PortalCodeBody>,
    @Ip() ip: string,
  ): Promise<z.output<typeof OtpChallengeDto>> {
    return this.portal.requestCode(body.phone, ip);
  }

  /** Code reçu : session de 2 heures. */
  @Post('session')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @ApiZodBody(PortalSessionBody)
  @ApiZodResponse(PortalSessionDto)
  openSession(
    @ValidBody(PortalSessionBody) body: z.output<typeof PortalSessionBody>,
  ): Promise<z.output<typeof PortalSessionDto>> {
    return this.portal.openSession(body.challengeId, body.code);
  }

  @Delete('session')
  @HttpCode(HttpStatus.NO_CONTENT)
  async closeSession(@Headers(SESSION_HEADER) token: string | undefined): Promise<void> {
    await this.portal.closeSession(token);
  }

  /** L'agence du numéro (ou null), ses pièces et ce qui manque pour chaque niveau. */
  @Get('me')
  @ApiZodResponse(PortalAgencyDto)
  async me(
    @Headers(SESSION_HEADER) token: string | undefined,
  ): Promise<z.output<typeof PortalAgencyDto>> {
    return this.portal.view(await this.portal.phoneOf(token));
  }

  @Post('agency')
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @ApiZodBody(PortalRegisterBody)
  @ApiZodResponse(PortalAgencyDto, HttpStatus.CREATED)
  async register(
    @Headers(SESSION_HEADER) token: string | undefined,
    @ValidBody(PortalRegisterBody) body: z.output<typeof PortalRegisterBody>,
    @Ip() ip: string,
  ): Promise<z.output<typeof PortalAgencyDto>> {
    return this.portal.register(await this.portal.phoneOf(token), body, ip);
  }

  /** Pièce de l'agence : photo ou PDF de 5 Mo au plus, chiffrée au stockage. */
  @Post('documents')
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 5_000_000, files: 1 } }))
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['file', 'type'],
      properties: {
        file: { type: 'string', format: 'binary' },
        type: { $ref: '#/components/schemas/AgencyDocumentType' },
        expiresOn: { type: 'string', format: 'date' },
      },
    },
  })
  @ApiZodResponse(AgencyDocumentDto, HttpStatus.CREATED)
  async upload(
    @Headers(SESSION_HEADER) token: string | undefined,
    @UploadedFile() file: Express.Multer.File | undefined,
    @Body(new ZodValidationPipe(UploadAgencyDocumentBody))
    body: z.output<typeof UploadAgencyDocumentBody>,
  ): Promise<z.output<typeof AgencyDocumentDto>> {
    const phone = await this.portal.phoneOf(token);
    if (!file)
      throw AppError.badRequest('VALIDATION_FAILED', {}, [{ path: 'file', message: 'requis' }]);
    return this.portal.upload(phone, body, file);
  }

  // --- Compte de l'agence (H11-2) -------------------------------------------------------------

  /** Soldes, numéro de retrait, limites, code PIN choisi ou non. */
  @Get('account')
  @ApiZodResponse(AgencyAccountDto)
  async accountView(
    @Headers(SESSION_HEADER) token: string | undefined,
  ): Promise<z.output<typeof AgencyAccountDto>> {
    return this.account.viewByPhone(await this.portal.phoneOf(token));
  }

  /** Mouvements du compte, du plus récent au plus ancien. */
  @Get('account/history')
  @ApiZodQuery(AgencyHistoryQuery)
  @ApiZodResponse(pageSchema(WalletLineDto))
  async history(
    @Headers(SESSION_HEADER) token: string | undefined,
    @ValidQuery(AgencyHistoryQuery) query: z.output<typeof AgencyHistoryQuery>,
  ) {
    return this.account.history(await this.portal.phoneOf(token), query);
  }

  /** Choix ou changement du code PIN (5 erreurs : bloqué 30 minutes). */
  @Put('account/pin')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @ApiZodBody(AgencyPinBody)
  async setPin(
    @Headers(SESSION_HEADER) token: string | undefined,
    @ValidBody(AgencyPinBody) body: z.output<typeof AgencyPinBody>,
  ): Promise<void> {
    await this.account.setPin(await this.portal.phoneOf(token), body);
  }

  /** Recharge par Mobile Money (frais en plus, payés par l'agence). */
  @Post('account/topups')
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @ApiZodBody(AgencyTopUpBody)
  @ApiZodResponse(PaymentDto, HttpStatus.CREATED)
  async topUp(
    @Headers(SESSION_HEADER) token: string | undefined,
    @ValidBody(AgencyTopUpBody) body: z.output<typeof AgencyTopUpBody>,
  ): Promise<z.output<typeof PaymentDto>> {
    return toPaymentDto(await this.account.topUp(await this.portal.phoneOf(token), body));
  }

  /** Numéro Mobile Money des retraits, avec le code PIN. */
  @Put('account/payout-phone')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @ApiZodBody(AgencyPayoutPhoneBody)
  async setPayoutPhone(
    @Headers(SESSION_HEADER) token: string | undefined,
    @ValidBody(AgencyPayoutPhoneBody) body: z.output<typeof AgencyPayoutPhoneBody>,
  ): Promise<void> {
    await this.account.setPayoutPhone(await this.portal.phoneOf(token), body);
  }

  /** Retrait vers le numéro de l'agence, avec le code PIN. */
  @Post('account/withdrawals')
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @ApiZodBody(AgencyWithdrawBody)
  @ApiZodResponse(PayoutDto, HttpStatus.CREATED)
  async withdraw(
    @Headers(SESSION_HEADER) token: string | undefined,
    @ValidBody(AgencyWithdrawBody) body: z.output<typeof AgencyWithdrawBody>,
  ): Promise<z.output<typeof PayoutDto>> {
    return this.account.withdraw(await this.portal.phoneOf(token), body);
  }
}

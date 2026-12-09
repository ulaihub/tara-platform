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
import {
  ApiZodBody,
  ApiZodResponse,
  ValidBody,
  ZodValidationPipe,
} from '../common/validation/zod.js';
import {
  AgencyDocumentDto,
  PortalAgencyDto,
  PortalCodeBody,
  PortalRegisterBody,
  PortalSessionBody,
  PortalSessionDto,
  UploadAgencyDocumentBody,
} from './agencies.schemas.js';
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
  constructor(private readonly portal: AgencyPortalService) {}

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
}

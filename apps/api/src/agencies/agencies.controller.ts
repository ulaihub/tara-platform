import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Req,
  Res,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiBody, ApiConsumes, ApiTags } from '@nestjs/swagger';
import type { Request, Response } from 'express';
import type { z } from 'zod';
import type { AuthUser } from '../auth/auth.types.js';
import { CurrentUser, Roles } from '../auth/decorators.js';
import { AppError } from '../common/errors/app-error.js';
import {
  ApiZodBody,
  ApiZodResponse,
  ValidBody,
  ZodValidationPipe,
} from '../common/validation/zod.js';
import { pageSchema } from '../common/pagination.js';
import { ApiZodQuery, ValidQuery } from '../common/validation/zod.js';
import { WalletLineDto } from '../finance/finance.schemas.js';
import { AgencyAccountService } from './agency-account.service.js';
import {
  AgencyAccountDto,
  AgencyHistoryQuery,
  AgencyDetailDto,
  AgencyDocumentDto,
  AgencyDto,
  AgencyListDto,
  AgencySettingsDto,
  CreateAgencyBody,
  ExtendAgencyBody,
  ReviewAgencyDocumentBody,
  SetAgencyBody,
  SetAgencyLevelBody,
  UpdateAgencyBody,
  UpdateAgencySettingsBody,
  UploadAgencyDocumentBody,
} from './agencies.schemas.js';
import { AgenciesService } from './agencies.service.js';

/** Agences partenaires (H11-1) : lues par l'équipe, créées et réglées par l'administrateur. */
@ApiTags('Back-office · agences')
@ApiBearerAuth()
@Roles('ADMIN', 'DISPATCHER', 'FINANCE')
@Controller('admin')
export class AdminAgenciesController {
  constructor(
    private readonly agencies: AgenciesService,
    private readonly account: AgencyAccountService,
  ) {}

  @Get('agencies')
  @ApiZodResponse(AgencyListDto)
  list(): Promise<z.output<typeof AgencyListDto>> {
    return this.agencies.list();
  }

  /** Limites du démarrage encadré (niveau 1). */
  @Get('agencies/settings')
  @ApiZodResponse(AgencySettingsDto)
  getSettings(): Promise<z.output<typeof AgencySettingsDto>> {
    return this.agencies.getSettings();
  }

  @Patch('agencies/settings')
  @Roles('ADMIN')
  @ApiZodBody(UpdateAgencySettingsBody)
  @ApiZodResponse(AgencySettingsDto)
  updateSettings(
    @CurrentUser() user: AuthUser,
    @ValidBody(UpdateAgencySettingsBody) body: z.output<typeof UpdateAgencySettingsBody>,
    @Req() request: Request,
  ): Promise<z.output<typeof AgencySettingsDto>> {
    return this.agencies.updateSettings(user, body, request);
  }

  /** Fiche complète : pièces, exigences des deux niveaux, délai des papiers. */
  @Get('agencies/:agencyId')
  @ApiZodResponse(AgencyDetailDto)
  detail(
    @Param('agencyId', ParseUUIDPipe) agencyId: string,
  ): Promise<z.output<typeof AgencyDetailDto>> {
    return this.agencies.detail(agencyId);
  }

  /** Compte de l'agence (H11-2) : soldes, numéro de retrait, limites. */
  @Get('agencies/:agencyId/account')
  @ApiZodResponse(AgencyAccountDto)
  async accountView(
    @Param('agencyId', ParseUUIDPipe) agencyId: string,
  ): Promise<z.output<typeof AgencyAccountDto>> {
    if (!(await this.agencies.exists(agencyId))) throw AppError.notFound('AGENCY_NOT_FOUND');
    return this.account.view(agencyId);
  }

  /** Mouvements du compte de l'agence. */
  @Get('agencies/:agencyId/account/history')
  @ApiZodQuery(AgencyHistoryQuery)
  @ApiZodResponse(pageSchema(WalletLineDto))
  accountHistory(
    @Param('agencyId', ParseUUIDPipe) agencyId: string,
    @ValidQuery(AgencyHistoryQuery) query: z.output<typeof AgencyHistoryQuery>,
  ) {
    return this.account.historyOf(agencyId, query);
  }

  /** Passage au niveau 1 (démarrage encadré) ou 2 (vérifiée), pièces validées. */
  @Post('agencies/:agencyId/level')
  @Roles('ADMIN')
  @HttpCode(HttpStatus.OK)
  @ApiZodBody(SetAgencyLevelBody)
  @ApiZodResponse(AgencyDetailDto)
  setLevel(
    @CurrentUser() user: AuthUser,
    @Param('agencyId', ParseUUIDPipe) agencyId: string,
    @ValidBody(SetAgencyLevelBody) body: z.output<typeof SetAgencyLevelBody>,
    @Req() request: Request,
  ): Promise<z.output<typeof AgencyDetailDto>> {
    return this.agencies.setLevel(user, agencyId, body.level, request);
  }

  /** Prolongation unique de 30 jours du délai du RCCM et du NIU, avec motif. */
  @Post('agencies/:agencyId/extension')
  @Roles('ADMIN')
  @HttpCode(HttpStatus.OK)
  @ApiZodBody(ExtendAgencyBody)
  @ApiZodResponse(AgencyDetailDto)
  extend(
    @CurrentUser() user: AuthUser,
    @Param('agencyId', ParseUUIDPipe) agencyId: string,
    @ValidBody(ExtendAgencyBody) body: z.output<typeof ExtendAgencyBody>,
    @Req() request: Request,
  ): Promise<z.output<typeof AgencyDetailDto>> {
    return this.agencies.extend(user, agencyId, body.reason, request);
  }

  /** Pièce déposée par l'équipe à la place de l'agence (secours) : photo ou PDF, 5 Mo. */
  @Post('agencies/:agencyId/documents')
  @Roles('ADMIN', 'DISPATCHER')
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
  upload(
    @CurrentUser() user: AuthUser,
    @Param('agencyId', ParseUUIDPipe) agencyId: string,
    @UploadedFile() file: Express.Multer.File | undefined,
    @Body(new ZodValidationPipe(UploadAgencyDocumentBody))
    body: z.output<typeof UploadAgencyDocumentBody>,
    @Req() request: Request,
  ): Promise<z.output<typeof AgencyDocumentDto>> {
    if (!file)
      throw AppError.badRequest('VALIDATION_FAILED', {}, [{ path: 'file', message: 'requis' }]);
    return this.agencies.uploadByTeam(user, agencyId, body, file, request);
  }

  /** Fichier déchiffré d'une pièce ; la consultation est inscrite au journal d'audit. */
  @Get('agency-documents/:documentId/file')
  @Roles('ADMIN', 'DISPATCHER')
  async documentFile(
    @CurrentUser() user: AuthUser,
    @Param('documentId', ParseUUIDPipe) documentId: string,
    @Req() request: Request,
    @Res() response: Response,
  ): Promise<void> {
    const file = await this.agencies.documentFile(user, documentId, request);
    response
      .status(HttpStatus.OK)
      .set({
        'Content-Type': file.mimeType,
        'Cache-Control': 'no-store',
        'Content-Disposition': `attachment; filename="piece-agence-${documentId}"`,
      })
      .send(file.buffer);
  }

  /** Pièce validée, ou refusée avec motif (le responsable est prévenu par SMS). */
  @Post('agency-documents/:documentId/review')
  @Roles('ADMIN', 'DISPATCHER')
  @HttpCode(HttpStatus.OK)
  @ApiZodBody(ReviewAgencyDocumentBody)
  @ApiZodResponse(AgencyDocumentDto)
  review(
    @CurrentUser() user: AuthUser,
    @Param('documentId', ParseUUIDPipe) documentId: string,
    @ValidBody(ReviewAgencyDocumentBody) body: z.output<typeof ReviewAgencyDocumentBody>,
    @Req() request: Request,
  ): Promise<z.output<typeof AgencyDocumentDto>> {
    return this.agencies.reviewDocument(user, documentId, body, request);
  }

  /** Nouvelle agence (« en attente ») : code tiré au hasard, 20 % pour Tara sauf autre taux. */
  @Post('agencies')
  @Roles('ADMIN')
  @ApiZodBody(CreateAgencyBody)
  @ApiZodResponse(AgencyDto, HttpStatus.CREATED)
  create(
    @CurrentUser() user: AuthUser,
    @ValidBody(CreateAgencyBody) body: z.output<typeof CreateAgencyBody>,
    @Req() request: Request,
  ): Promise<z.output<typeof AgencyDto>> {
    return this.agencies.create(user, body, request);
  }

  /** Fiche, part de Tara ou suspension (livreurs et boutiques rendus à Tara). */
  @Patch('agencies/:agencyId')
  @Roles('ADMIN')
  @ApiZodBody(UpdateAgencyBody)
  @ApiZodResponse(AgencyDto)
  update(
    @CurrentUser() user: AuthUser,
    @Param('agencyId', ParseUUIDPipe) agencyId: string,
    @ValidBody(UpdateAgencyBody) body: z.output<typeof UpdateAgencyBody>,
    @Req() request: Request,
  ): Promise<z.output<typeof AgencyDto>> {
    return this.agencies.update(user, agencyId, body, request);
  }

  /** Rattache une boutique à une agence (ou la rend à Tara : null). */
  @Put('merchants/:merchantId/agency')
  @Roles('ADMIN')
  @ApiZodBody(SetAgencyBody)
  async setMerchantAgency(
    @CurrentUser() user: AuthUser,
    @Param('merchantId', ParseUUIDPipe) merchantId: string,
    @ValidBody(SetAgencyBody) body: z.output<typeof SetAgencyBody>,
    @Req() request: Request,
  ): Promise<{ agencyId: string | null }> {
    await this.agencies.setMerchantAgency(user, merchantId, body.agencyId, request);
    return { agencyId: body.agencyId };
  }
}

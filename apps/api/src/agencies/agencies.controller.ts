import {
  Controller,
  Get,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Req,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import type { z } from 'zod';
import type { AuthUser } from '../auth/auth.types.js';
import { CurrentUser, Roles } from '../auth/decorators.js';
import { ApiZodBody, ApiZodResponse, ValidBody } from '../common/validation/zod.js';
import {
  AgencyDto,
  AgencyListDto,
  CreateAgencyBody,
  SetAgencyBody,
  UpdateAgencyBody,
} from './agencies.schemas.js';
import { AgenciesService } from './agencies.service.js';

/** Agences partenaires (H11-1) : lues par l'équipe, créées et réglées par l'administrateur. */
@ApiTags('Back-office · agences')
@ApiBearerAuth()
@Roles('ADMIN', 'DISPATCHER', 'FINANCE')
@Controller('admin')
export class AdminAgenciesController {
  constructor(private readonly agencies: AgenciesService) {}

  @Get('agencies')
  @ApiZodResponse(AgencyListDto)
  list(): Promise<z.output<typeof AgencyListDto>> {
    return this.agencies.list();
  }

  /** Nouvelle agence : code tiré au hasard, 20 % pour Tara sauf autre taux. */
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

  /** Nom, part de Tara ou suspension. */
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

import {
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Request } from 'express';
import type { z } from 'zod';
import { AuditService } from '../audit/audit.service.js';
import type { AuthUser } from '../auth/auth.types.js';
import { CurrentUser, Public, Roles } from '../auth/decorators.js';
import { AppError } from '../common/errors/app-error.js';
import { ApiZodBody, ApiZodResponse, ValidBody } from '../common/validation/zod.js';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  ApproveLandmarkBody,
  LandmarkBody,
  LandmarkDto,
  LandmarkListDto,
  PendingLandmarkListDto,
  ProposalResultDto,
} from './landmarks.schemas.js';
import { shortName } from '../orders/orders.service.js';
import { ZonesRepository } from './zones.repository.js';

const CITY = 'Douala';

/** Repères actifs de la ville, avec une version qui change à chaque ajout ou retrait. */
async function activeLandmarks(prisma: PrismaService): Promise<z.output<typeof LandmarkListDto>> {
  const rows = await prisma.landmark.findMany({
    where: { city: CITY },
    select: {
      id: true,
      name: true,
      latitude: true,
      longitude: true,
      active: true,
      updatedAt: true,
    },
    orderBy: { name: 'asc' },
  });
  const latest = rows.reduce((max, row) => Math.max(max, row.updatedAt.getTime()), 0);
  return {
    version: `${rows.length}-${latest}`,
    items: rows
      .filter((row) => row.active)
      .map(({ id, name, latitude, longitude }) => ({ id, name, latitude, longitude })),
  };
}

/** Repères de Douala pour les cartes des apps (carrefours, ronds-points, lieux connus). */
@ApiTags('Adresses')
@ApiBearerAuth()
@Controller('map/landmarks')
export class LandmarksController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @ApiZodResponse(LandmarkListDto)
  list(): Promise<z.output<typeof LandmarkListDto>> {
    return activeLandmarks(this.prisma);
  }
}

/**
 * Les mêmes repères pour la page web (suivi, « placez votre point ») : des noms de lieux publics
 * (dont ceux d'OpenStreetMap), aucune donnée personnelle. Lus par le serveur de la page, qui
 * les garde quelques minutes.
 */
@ApiTags('Adresses')
@Public()
@Throttle({ default: { limit: 60, ttl: 60_000 } })
@Controller('public/landmarks')
export class PublicLandmarksController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @ApiZodResponse(LandmarkListDto)
  list(): Promise<z.output<typeof LandmarkListDto>> {
    return activeLandmarks(this.prisma);
  }
}

/** Propositions d'un livreur par jour, au plus (au-delà : « réessayez demain »). */
export const LANDMARK_PROPOSALS_PER_DAY = 10;

/**
 * Un livreur propose un repère que la carte ne connaît pas (« Carrefour Excellence ») : il
 * arrive inactif, « à vérifier » ; l'équipe le valide ou le refuse dans le back-office.
 */
@ApiTags('Livreur')
@ApiBearerAuth()
@Roles('RIDER')
@Controller('rider/landmarks')
export class RiderLandmarksController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly zones: ZonesRepository,
  ) {}

  @Post()
  @ApiZodBody(LandmarkBody)
  @ApiZodResponse(ProposalResultDto, HttpStatus.CREATED)
  async propose(
    @CurrentUser() user: AuthUser,
    @ValidBody(LandmarkBody) body: z.output<typeof LandmarkBody>,
  ): Promise<z.output<typeof ProposalResultDto>> {
    const areas = await this.zones.findContaining(body.latitude, body.longitude, 'SERVICE_AREA');
    if (areas.length === 0) throw AppError.unprocessable('OUT_OF_SERVICE_AREA');
    // Déjà connu (même nom à moins de 150 m, publié ou en attente) : rien à ajouter.
    const known = await this.prisma.$queryRaw<{ id: string }[]>`
      SELECT id FROM landmarks
       WHERE city = ${CITY} AND (active OR pending) AND lower(name) = lower(${body.name})
         AND ST_DWithin(ST_SetSRID(ST_MakePoint(longitude, latitude), 4326)::geography,
                        ST_SetSRID(ST_MakePoint(${body.longitude}, ${body.latitude}), 4326)::geography, 150)
       LIMIT 1`;
    if (known.length > 0) return { status: 'ALREADY_KNOWN' };
    const today = await this.prisma.landmark.count({
      where: {
        createdById: user.id,
        pending: true,
        createdAt: { gte: new Date(Date.now() - 86_400_000) },
      },
    });
    if (today >= LANDMARK_PROPOSALS_PER_DAY) {
      throw AppError.tooMany('LANDMARK_PROPOSAL_LIMIT', { max: LANDMARK_PROPOSALS_PER_DAY });
    }
    await this.prisma.landmark.create({
      data: { ...body, city: CITY, active: false, pending: true, createdById: user.id },
    });
    return { status: 'SENT' };
  }
}

/** L'équipe ajoute les repères que la carte ne connaît pas, et retire ceux qui sont faux. */
@ApiTags('Back-office · zones')
@ApiBearerAuth()
@Roles('ADMIN', 'DISPATCHER')
@Controller('admin/landmarks')
export class AdminLandmarksController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly zones: ZonesRepository,
    private readonly audit: AuditService,
  ) {}

  @Get()
  @ApiZodResponse(LandmarkListDto)
  async list(): Promise<z.output<typeof LandmarkListDto>> {
    return activeLandmarks(this.prisma);
  }

  @Post()
  @ApiZodBody(LandmarkBody)
  @ApiZodResponse(LandmarkDto, HttpStatus.CREATED)
  async create(
    @CurrentUser() user: AuthUser,
    @ValidBody(LandmarkBody) body: z.output<typeof LandmarkBody>,
    @Req() request: Request,
  ): Promise<z.output<typeof LandmarkDto>> {
    // Un repère hors de la zone desservie ne servirait à personne (et trahirait une erreur).
    const areas = await this.zones.findContaining(body.latitude, body.longitude, 'SERVICE_AREA');
    if (areas.length === 0) throw AppError.unprocessable('OUT_OF_SERVICE_AREA');
    const landmark = await this.prisma.landmark.create({
      data: { ...body, city: CITY, createdById: user.id },
      select: { id: true, name: true, latitude: true, longitude: true },
    });
    await this.audit.record({
      actor: user,
      action: 'landmark.created',
      entityType: 'landmark',
      entityId: landmark.id,
      after: landmark,
      request,
    });
    return landmark;
  }

  /** Repères proposés par les livreurs, les plus anciens d'abord. */
  @Get('pending')
  @ApiZodResponse(PendingLandmarkListDto)
  async pending(): Promise<z.output<typeof PendingLandmarkListDto>> {
    const rows = await this.prisma.landmark.findMany({
      where: { city: CITY, pending: true },
      orderBy: { createdAt: 'asc' },
      select: {
        id: true,
        name: true,
        latitude: true,
        longitude: true,
        createdAt: true,
        createdById: true,
      },
    });
    const ids = [...new Set(rows.flatMap((row) => (row.createdById ? [row.createdById] : [])))];
    const users = await this.prisma.user.findMany({
      where: { id: { in: ids } },
      select: { id: true, fullName: true },
    });
    const names = new Map(users.map((u) => [u.id, shortName(u.fullName)]));
    return {
      items: rows.map((row) => ({
        id: row.id,
        name: row.name,
        latitude: row.latitude,
        longitude: row.longitude,
        proposedBy: (row.createdById && names.get(row.createdById)) ?? null,
        proposedAt: row.createdAt.toISOString(),
      })),
    };
  }

  /** Valide un repère proposé (nom corrigé au besoin) : il s'affiche dans les apps. */
  @Post(':id/approve')
  @HttpCode(HttpStatus.OK)
  @ApiZodBody(ApproveLandmarkBody)
  @ApiZodResponse(LandmarkDto)
  async approve(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @ValidBody(ApproveLandmarkBody) body: z.output<typeof ApproveLandmarkBody>,
    @Req() request: Request,
  ): Promise<z.output<typeof LandmarkDto>> {
    const landmark = await this.decide(id);
    const updated = await this.prisma.landmark.update({
      where: { id },
      data: { pending: false, active: true, ...(body.name ? { name: body.name } : {}) },
      select: { id: true, name: true, latitude: true, longitude: true },
    });
    await this.audit.record({
      actor: user,
      action: 'landmark.approved',
      entityType: 'landmark',
      entityId: id,
      before: { name: landmark.name },
      after: { name: updated.name },
      request,
    });
    return updated;
  }

  /** Refuse un repère proposé : il ne s'affichera pas (gardé pour l'historique). */
  @Post(':id/reject')
  @HttpCode(HttpStatus.NO_CONTENT)
  async reject(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Req() request: Request,
  ): Promise<void> {
    const landmark = await this.decide(id);
    await this.prisma.landmark.update({ where: { id }, data: { pending: false } });
    await this.audit.record({
      actor: user,
      action: 'landmark.rejected',
      entityType: 'landmark',
      entityId: id,
      before: { name: landmark.name },
      request,
    });
  }

  private async decide(id: string): Promise<{ name: string }> {
    const landmark = await this.prisma.landmark.findUnique({ where: { id } });
    if (!landmark || landmark.city !== CITY) throw AppError.notFound('NOT_FOUND');
    if (!landmark.pending) throw AppError.conflict('LANDMARK_NOT_PENDING');
    return landmark;
  }

  /** Retiré des cartes (gardé en base pour l'historique). */
  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Req() request: Request,
  ): Promise<void> {
    const landmark = await this.prisma.landmark.findUnique({ where: { id } });
    if (!landmark?.active) throw AppError.notFound('NOT_FOUND');
    await this.prisma.landmark.update({ where: { id }, data: { active: false } });
    await this.audit.record({
      actor: user,
      action: 'landmark.removed',
      entityType: 'landmark',
      entityId: id,
      before: { name: landmark.name },
      request,
    });
  }
}

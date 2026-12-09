import { Controller, Get, HttpCode, HttpStatus, Inject, Post, Put, Req, Res } from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiProduces, ApiTags } from '@nestjs/swagger';
import type { Request, Response } from 'express';
import { z } from 'zod';
import { AuditService } from '../audit/audit.service.js';
import type { AuthUser } from '../auth/auth.types.js';
import { CurrentUser, Roles } from '../auth/decorators.js';
import { maskPhone } from '../common/phone.js';
import { ApiZodBody, ApiZodResponse, ValidBody } from '../common/validation/zod.js';
import { ENV } from '../config/config.module.js';
import type { Env } from '../config/env.js';
import type { Payout, RevenueSweep } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { csvCell } from './journal-export.service.js';
import { RevenueSweepService } from './revenue-sweep.service.js';

const SweepStatus = z.enum([
  'SENT',
  'NOTHING_DUE',
  'TOO_SMALL',
  'NOT_COVERED',
  'PAUSED',
  'NOT_CONFIGURED',
]);
const PayoutStatus = z.enum([
  'PENDING',
  'AWAITING_APPROVAL',
  'PROCESSING',
  'SUCCEEDED',
  'FAILED',
  'CANCELLED',
]);

export const RevenueSweepDto = z
  .object({
    id: z.uuid(),
    /** Lundi de la semaine (AAAA-MM-JJ). */
    week: z.string(),
    /** Fin de la période comptée (lundi 0 h, heure du Cameroun). */
    periodEnd: z.iso.datetime(),
    status: SweepStatus,
    /** Part de Tara restant à virer à la fin de la période. */
    due: z.int(),
    /** Montant viré (0 sans envoi). */
    amount: z.int(),
    mobileMoneyBalance: z.int(),
    owedToOthers: z.int(),
    /** Issue de l'envoi (null sans envoi). */
    payoutStatus: PayoutStatus.nullable(),
    /** Frais Mobile Money du virement. */
    fee: z.int(),
    failureReason: z.string().nullable(),
    createdAt: z.iso.datetime(),
    completedAt: z.iso.datetime().nullable(),
  })
  .meta({ id: 'RevenueSweep' });

export const RevenueSweepPageDto = z
  .object({
    /** Numéro du compte « Recettes Tara » masqué ; null s'il n'est pas réglé sur le serveur. */
    account: z.string().nullable(),
    paused: z.boolean(),
    /** Heure du virement du lundi (heure du Cameroun). */
    hour: z.int(),
    /** Part de Tara à virer à ce jour (indicatif : le virement compte jusqu'au lundi 0 h). */
    dueNow: z.int(),
    items: z.array(RevenueSweepDto),
  })
  .meta({ id: 'RevenueSweepPage' });

export const RevenueSweepPauseBody = z.object({ paused: z.boolean() });

type SweepRow = RevenueSweep & { payout: Payout | null };

function toDto(sweep: SweepRow): z.output<typeof RevenueSweepDto> {
  return {
    id: sweep.id,
    week: sweep.week,
    periodEnd: sweep.periodEnd.toISOString(),
    status: sweep.status,
    due: sweep.due,
    amount: sweep.amount,
    mobileMoneyBalance: sweep.mobileMoneyBalance,
    owedToOthers: sweep.owedToOthers,
    payoutStatus: sweep.payout?.status ?? null,
    fee: sweep.payout?.fee ?? 0,
    failureReason: sweep.payout?.failureReason ?? null,
    createdAt: sweep.createdAt.toISOString(),
    completedAt: sweep.payout?.completedAt?.toISOString() ?? null,
  };
}

const STATUS_LABELS: Record<RevenueSweep['status'], string> = {
  SENT: 'Envoyé',
  NOTHING_DUE: 'Rien à virer',
  TOO_SMALL: 'Reporté (sous le minimum)',
  NOT_COVERED: 'Bloqué : argent insuffisant',
  PAUSED: 'Suspendu',
  NOT_CONFIGURED: 'Numéro non réglé',
};
const PAYOUT_LABELS: Record<Payout['status'], string> = {
  PENDING: 'En attente',
  AWAITING_APPROVAL: 'À valider',
  PROCESSING: 'En cours',
  SUCCEEDED: 'Reçu',
  FAILED: 'Échoué',
  CANCELLED: 'Annulé',
};

/** Compte « Recettes Tara » (H11a) : relevé des virements, export, suspension, relance. */
@ApiTags('Back-office · finance')
@ApiBearerAuth()
@Roles('ADMIN', 'FINANCE')
@Controller('admin/finance/revenue-sweeps')
export class RevenueSweepController {
  constructor(
    private readonly sweeps: RevenueSweepService,
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    @Inject(ENV) private readonly env: Env,
  ) {}

  private rows(take?: number): Promise<SweepRow[]> {
    return this.prisma.revenueSweep.findMany({
      orderBy: { week: 'desc' },
      include: { payout: true },
      ...(take ? { take } : {}),
    });
  }

  @Get()
  @ApiZodResponse(RevenueSweepPageDto)
  async list(): Promise<z.output<typeof RevenueSweepPageDto>> {
    const phone = this.env.REVENUE_SWEEP_PHONE;
    return {
      account: phone ? maskPhone(phone) : null,
      paused: await this.sweeps.paused(),
      hour: this.env.REVENUE_SWEEP_HOUR,
      dueNow: (await this.sweeps.figures(new Date())).due,
      items: (await this.rows(60)).map(toDto),
    };
  }

  /** Relevé complet des virements, CSV (séparateur point-virgule). */
  @Get('export.csv')
  @ApiProduces('text/csv')
  @ApiOkResponse({ description: 'Relevé CSV des virements', schema: { type: 'string' } })
  async csv(
    @CurrentUser() user: AuthUser,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<string> {
    const header = [
      'Semaine du',
      'Décision',
      'Part de Tara due (FCFA)',
      'Montant viré (FCFA)',
      'Frais Mobile Money (FCFA)',
      'Envoi',
      'Mobile Money chez le prestataire (FCFA)',
      'Dû aux autres (FCFA)',
      'Reçu le',
      'Motif d’échec',
    ];
    const rows = (await this.rows()).map((sweep) => [
      sweep.week,
      STATUS_LABELS[sweep.status],
      sweep.due,
      sweep.amount,
      sweep.payout?.fee ?? 0,
      sweep.payout ? PAYOUT_LABELS[sweep.payout.status] : '',
      sweep.mobileMoneyBalance,
      sweep.owedToOthers,
      sweep.payout?.completedAt?.toISOString() ?? '',
      sweep.payout?.failureReason ?? '',
    ]);
    await this.audit.record({
      actor: user,
      action: 'finance.revenue_sweeps_exported',
      entityType: 'revenue_sweep',
      entityId: 'all',
      request,
    });
    response.setHeader('Content-Type', 'text/csv; charset=utf-8');
    response.setHeader('Content-Disposition', 'attachment; filename="tara-recettes.csv"');
    return `﻿${[header, ...rows].map((row) => row.map(csvCell).join(';')).join('\r\n')}\r\n`;
  }

  /** Suspend ou reprend les virements automatiques. */
  @Put('pause')
  @ApiZodBody(RevenueSweepPauseBody)
  @ApiZodResponse(RevenueSweepPageDto)
  async pause(
    @CurrentUser() user: AuthUser,
    @ValidBody(RevenueSweepPauseBody) body: z.output<typeof RevenueSweepPauseBody>,
    @Req() request: Request,
  ): Promise<z.output<typeof RevenueSweepPageDto>> {
    const before = await this.sweeps.paused();
    await this.sweeps.setPaused(body.paused, user.id);
    await this.audit.record({
      actor: user,
      action: body.paused ? 'finance.revenue_sweeps_paused' : 'finance.revenue_sweeps_resumed',
      entityType: 'revenue_sweep',
      entityId: 'settings',
      before: { paused: before },
      after: { paused: body.paused },
      request,
    });
    return this.list();
  }

  /** Relance le virement de la semaine (après une alerte, une reprise ou un échec). */
  @Post('run')
  @HttpCode(HttpStatus.OK)
  @ApiZodResponse(RevenueSweepDto)
  async run(
    @CurrentUser() user: AuthUser,
    @Req() request: Request,
  ): Promise<z.output<typeof RevenueSweepDto>> {
    const sweep = await this.sweeps.run();
    await this.audit.record({
      actor: user,
      action: 'finance.revenue_sweep_run',
      entityType: 'revenue_sweep',
      entityId: sweep.id,
      after: { week: sweep.week, status: sweep.status, amount: sweep.amount },
      request,
    });
    return toDto(
      await this.prisma.revenueSweep.findUniqueOrThrow({
        where: { id: sweep.id },
        include: { payout: true },
      }),
    );
  }
}

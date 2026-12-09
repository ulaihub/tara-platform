import { Inject, Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { addDays, CAMEROON_TIME_ZONE, cameroonDate, daysLeft, shortDate } from '../common/time.js';
import { ENV } from '../config/config.module.js';
import type { Env } from '../config/env.js';
import { NotificationService } from '../notifications/notification.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { REMINDER_DAYS } from '../riders/kyc-expiry.service.js';
import { AgenciesService } from './agencies.service.js';
import {
  AGENCY_DOCUMENT_LABELS,
  missingRequirements,
  PAPERS_REQUIREMENTS,
  papersStage,
  starterDay,
} from './agency-documents.js';

/** Ce que l'équipe lit dans l'alerte, par étape. */
const OPS_ACTIONS: Record<number, string> = {
  1: 'Rappel envoye au responsable.',
  2: 'Dernier rappel envoye au responsable.',
  3: 'Mode restreint : plus d ajout, retraits geles.',
  4: 'Aucune suspension automatique : a decider par l equipe.',
};

/**
 * Suivi quotidien des agences au niveau 1 (H11-1b) : RCCM et NIU attendus sous 30 jours,
 * sans coupure brutale. Jours 20 et 27 : SMS au responsable et alerte à l'équipe ; jour 30 :
 * mode restreint (calculé à la lecture), SMS et alerte ; jour 60 : alerte à l'équipe, aucune
 * suspension automatique. Aussi : pièces expirées et rappels avant expiration.
 */
@Injectable()
export class AgencyPapersService {
  private readonly logger = new Logger(AgencyPapersService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly agencies: AgenciesService,
    private readonly notifications: NotificationService,
    @Inject(ENV) private readonly env: Env,
  ) {}

  @Cron('0 8 * * *', { name: 'agency-papers', timeZone: CAMEROON_TIME_ZONE })
  async scheduled(): Promise<void> {
    if (!this.env.JOBS_ENABLED) return;
    const papers = await this.run(new Date());
    const expiry = await this.expiry(new Date());
    this.logger.log(
      `Agences : ${papers.alerts} alertes de papiers ; pièces expirées : ${expiry.expired}, rappels : ${expiry.reminded}`,
    );
  }

  async run(now: Date): Promise<{ alerts: number }> {
    const agencies = await this.prisma.agency.findMany({
      where: { status: 'STARTER', papersDueAt: { not: null } },
      include: { documents: { select: { type: true, status: true, createdAt: true } } },
    });
    let alerts = 0;
    for (const agency of agencies) {
      if (!agency.papersDueAt || !agency.starterAt) continue;
      if (missingRequirements(PAPERS_REQUIREMENTS, agency.documents).length === 0) continue;
      const stage = papersStage(agency.papersDueAt, now);
      if (stage <= agency.papersAlertStage) continue;
      // Étape notée d'abord : une alerte n'est jamais envoyée deux fois.
      const { count } = await this.prisma.agency.updateMany({
        where: { id: agency.id, papersAlertStage: agency.papersAlertStage },
        data: { papersAlertStage: stage },
      });
      if (count !== 1) continue;
      const due = shortDate(agency.papersDueAt);
      const url = this.agencies.portalUrl();
      if (stage <= 2) {
        await this.agencies.toManager(agency, 'AGENCY_PAPERS_REMINDER', {
          days: String(daysLeft(agency.papersDueAt, now)),
          due,
          url,
        });
      } else if (stage === 3) {
        await this.agencies.toManager(agency, 'AGENCY_PAPERS_RESTRICTED', { url });
      }
      try {
        await this.notifications.toOps('OPS_AGENCY_PAPERS', {
          agency: agency.name,
          day: String(starterDay(agency.starterAt, now)),
          action: OPS_ACTIONS[stage] ?? '',
        });
      } catch (error) {
        this.logger.warn(`Alerte équipe non envoyée (agence ${agency.id}) : ${String(error)}`);
      }
      alerts += 1;
    }
    return { alerts };
  }

  /** Pièces dont la date est dépassée : EXPIRED ; rappels 30, 7 et 1 jours avant. */
  async expiry(now: Date): Promise<{ expired: number; reminded: number }> {
    const today = new Date(`${cameroonDate(now)}T00:00:00Z`);
    const { count: expired } = await this.prisma.agencyDocument.updateMany({
      where: { status: 'APPROVED', expiresOn: { lt: today } },
      data: { status: 'EXPIRED' },
    });
    const expiring = await this.prisma.agencyDocument.findMany({
      where: {
        status: 'APPROVED',
        expiresOn: { in: REMINDER_DAYS.map((days) => addDays(today, days)) },
      },
      include: { agency: { include: { documents: true } } },
    });
    let reminded = 0;
    for (const doc of expiring) {
      const renewed = doc.agency.documents.some(
        (other) =>
          other.type === doc.type &&
          other.createdAt > doc.createdAt &&
          (other.status === 'PENDING' || other.status === 'APPROVED'),
      );
      if (renewed || !doc.expiresOn || doc.agency.status === 'SUSPENDED') continue;
      await this.agencies.toManager(doc.agency, 'AGENCY_DOCUMENT_EXPIRING', {
        document: AGENCY_DOCUMENT_LABELS[doc.type],
        date: shortDate(doc.expiresOn),
        url: this.agencies.portalUrl(),
      });
      reminded += 1;
    }
    return { expired, reminded };
  }
}

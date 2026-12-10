import { Inject, Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { cameroonDate, cameroonHour } from '../common/time.js';
import { ENV } from '../config/config.module.js';
import type { Env } from '../config/env.js';
import { AgencyWalletService } from '../finance/agency-wallet.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { AgenciesService } from './agencies.service.js';

/** SMS envoyés entre 7 h et 20 h (heure du Cameroun), jamais la nuit. */
const FIRST_HOUR = 7;
const LAST_HOUR = 20;

/** « 3 500 » : montant lisible dans un SMS (espaces ordinaires). */
const amount = (value: number): string =>
  new Intl.NumberFormat('fr-FR').format(value).replace(/ | /g, ' ');

/**
 * Alerte de solde des agences (H11-4, décision du 09/12) : quand le compte couvre moins
 * d'environ 10 courses en espèces, SMS au responsable, **au plus un par jour**. L'alerte
 * avertit seulement : rien n'est bloqué (sans solde, la course va déjà aux livreurs Tara).
 * La page de l'agence montre aussi un bandeau tant que le solde est bas.
 */
@Injectable()
export class AgencyBalanceAlertService {
  private readonly logger = new Logger(AgencyBalanceAlertService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly wallet: AgencyWalletService,
    private readonly agencies: AgenciesService,
    @Inject(ENV) private readonly env: Env,
  ) {}

  @Cron('0 */15 * * * *', { name: 'agency-low-balance' })
  async scheduled(): Promise<void> {
    if (!this.env.JOBS_ENABLED) return;
    const { alerts } = await this.run(new Date());
    if (alerts > 0) this.logger.log(`Agences : ${alerts} alertes de solde bas`);
  }

  async run(now: Date): Promise<{ alerts: number }> {
    const hour = cameroonHour(now);
    if (hour < FIRST_HOUR || hour >= LAST_HOUR) return { alerts: 0 };
    const agencies = await this.prisma.agency.findMany({
      where: { status: { in: ['STARTER', 'VERIFIED'] } },
    });
    const settings = await this.prisma.agencySettings.findUnique({ where: { id: 1 } });
    const smsFee = settings?.smsFeePerOrder ?? 50;
    const today = cameroonDate(now);
    let alerts = 0;
    for (const agency of agencies) {
      const last = agency.lowBalanceAlertedAt;
      if (last && cameroonDate(last) === today) continue;
      const { balance } = await this.wallet.balances(agency.id);
      const threshold = await this.wallet.lowBalanceThreshold(agency, smsFee, now);
      if (balance >= threshold) continue;
      // Date notée d'abord : deux serveurs n'envoient jamais deux SMS le même jour.
      const { count } = await this.prisma.agency.updateMany({
        where: { id: agency.id, lowBalanceAlertedAt: last },
        data: { lowBalanceAlertedAt: now },
      });
      if (count !== 1) continue;
      await this.agencies.toManager(agency, 'AGENCY_LOW_BALANCE', {
        balance: amount(balance),
        url: `${this.agencies.portalUrl()}#compte`,
      });
      alerts += 1;
    }
    return { alerts };
  }
}

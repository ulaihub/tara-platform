import { Injectable, Logger } from '@nestjs/common';
import { periodStart } from '../common/time.js';
import type { Order, Prisma } from '../generated/prisma/client.js';
import {
  type AccountSpec,
  agencyCash,
  agencyReserved,
  agencyTaraShare,
  agencyWallet,
  PLATFORM_ACCOUNTS,
  riderPayable,
} from './ledger.accounts.js';
import { LedgerService, type PostingInput } from './ledger.service.js';

type Tx = Prisma.TransactionClient;

/** Agence qui travaille : niveau 1 ou vérifiée (une agence en attente ou suspendue, non). */
const ACTIVE_AGENCY = ['STARTER', 'VERIFIED'] as const;

/**
 * Course en espèces : les frais de livraison ne sont pas payés d'avance en ligne (l'expéditeur
 * paie en espèces, ou le destinataire paie à la porte). La part de Tara est alors mise de
 * côté sur le compte de l'agence à la création.
 */
export function needsAgencyHold(order: Pick<Order, 'feePayer' | 'feePaymentMethod'>): boolean {
  return order.feePayer === 'RECIPIENT' || order.feePaymentMethod === 'CASH';
}

/**
 * Argent des courses d'une agence partenaire (H11-2, décisions du 09/12 et du 10/12).
 *
 * - Création : course d'un expéditeur rattaché à une agence active. Pour une course en
 *   espèces, la part de Tara (taux de l'agence + frais de SMS) est mise de côté sur son
 *   compte ; s'il ne suffit pas, la course reste une course de Tara (l'agence ne touche rien).
 * - Course faite par un livreur de l'agence : à la fin, l'agence reçoit le prix de la course
 *   moins la part de Tara, les frais de SMS et les frais Mobile Money restés à la charge de
 *   Tara ; les espèces encaissées par son livreur sont à elle. Tara ne paie pas ce livreur.
 * - Course faite par un livreur Tara : course de Tara (70 % au livreur), la part mise de côté
 *   revient à l'agence, comme pour une annulation.
 *
 * Aucune dette : la base refuse tout solde négatif sur les comptes d'une agence, et ce que
 * Tara prend sur une course ne dépasse jamais ce que la course apporte.
 */
@Injectable()
export class AgencyOrdersService {
  private readonly logger = new Logger(AgencyOrdersService.name);

  constructor(private readonly ledger: LedgerService) {}

  /** À la création : course d'agence ou non, et mise de côté pour une course en espèces. */
  async onCreated(tx: Tx, order: Order): Promise<void> {
    if (!order.merchantId) return;
    const merchant = await tx.merchantProfile.findUnique({
      where: { id: order.merchantId },
      select: { agency: { select: { id: true, status: true, taraShareBps: true, name: true } } },
    });
    const agency = merchant?.agency;
    if (!agency || !(ACTIVE_AGENCY as readonly string[]).includes(agency.status)) return;
    const settings = await tx.agencySettings.findUnique({ where: { id: 1 } });
    const smsFee = settings?.smsFeePerOrder ?? 50;
    let hold = 0;
    if (needsAgencyHold(order)) {
      // Verrou du compte : deux créations simultanées ne dépassent ni le solde ni le plafond.
      const wallet = agencyWallet(agency.id);
      await this.ledger.lock(tx, [wallet]);
      // Niveau 1 : espèces de la journée plafonnées pour toute l'agence (H11-3) ; au-delà, la
      // course va aux livreurs Tara.
      if (agency.status === 'STARTER') {
        const limit = settings?.starterDailyCashLimit ?? 150_000;
        const today = await this.cashToday(tx, agency.id, order.id);
        if (today + order.totalPrice > limit) {
          this.logger.log(
            `Course ${order.reference} : plafond d'espèces du jour de l'agence ${agency.id} atteint (${today} F), course de Tara`,
          );
          return;
        }
      }
      hold = agencyTaraShare(order.totalPrice, agency.taraShareBps) + smsFee;
      const balance = await this.ledger.balance(wallet, tx);
      if (balance < hold) {
        // Solde trop bas : la course est une course de Tara (décision du 09/12).
        this.logger.log(
          `Course ${order.reference} : compte de l'agence ${agency.id} insuffisant (${balance} < ${hold}), course de Tara`,
        );
        return;
      }
      if (hold > 0) {
        await this.ledger.post(tx, {
          kind: 'AGENCY_SHARE_HELD',
          description: `Part de Tara mise de côté pour la course ${order.reference} (espèces)`,
          idempotencyKey: `order:${order.id}:agency-hold`,
          orderId: order.id,
          postings: [
            { account: wallet, amount: hold },
            { account: agencyReserved(agency.id), amount: -hold },
          ],
        });
      }
    }
    await tx.order.update({
      where: { id: order.id },
      data: {
        agencyId: agency.id,
        agencyShareBps: agency.taraShareBps,
        agencySmsFee: smsFee,
        agencyHold: hold,
      },
    });
  }

  /**
   * Frais de livraison en espèces des courses de l'agence créées aujourd'hui (heure du
   * Cameroun), hors courses annulées. Appelé sous le verrou du compte de l'agence.
   */
  private async cashToday(tx: Tx, agencyId: string, exceptOrderId: string): Promise<number> {
    const sum = await tx.order.aggregate({
      where: {
        agencyId,
        id: { not: exceptOrderId },
        agencyHold: { gt: 0 },
        status: { not: 'CANCELLED' },
        createdAt: { gte: periodStart('day', new Date()) },
      },
      _sum: { totalPrice: true },
    });
    return sum._sum.totalPrice ?? 0;
  }

  /** Agence de la course si ce livreur en fait partie ; sinon null (course de Tara). */
  async agencyOfRider(tx: Tx, order: Order, riderId: string): Promise<string | null> {
    if (!order.agencyId) return null;
    const rider = await tx.riderProfile.findUnique({
      where: { id: riderId },
      select: { agencyId: true },
    });
    return rider?.agencyId === order.agencyId ? order.agencyId : null;
  }

  /**
   * Compte débité des frais de livraison encaissés en espèces par ce livreur : les espèces
   * de l'agence pour son livreur, sinon le solde du livreur (fonctionnement de Tara).
   */
  async cashFeeAccount(tx: Tx, order: Order, riderId: string): Promise<AccountSpec> {
    const agencyId = await this.agencyOfRider(tx, order, riderId);
    return agencyId ? agencyCash(agencyId) : riderPayable(riderId);
  }

  /**
   * Bénéficiaire et part d'un frais partagé (attente, annulation, nouvelle tentative) : pour
   * un livreur de l'agence, l'agence reçoit le frais moins la part de Tara de l'agence.
   */
  async feeShare(
    tx: Tx,
    order: Order,
    riderId: string,
    fee: number,
    riderPart: number,
  ): Promise<{ account: AccountSpec; part: number }> {
    const agencyId = await this.agencyOfRider(tx, order, riderId);
    if (!agencyId) return { account: riderPayable(riderId), part: riderPart };
    return {
      account: agencyWallet(agencyId),
      part: fee - agencyTaraShare(fee, order.agencyShareBps),
    };
  }

  /** Rend à l'agence la part mise de côté (annulation, course faite par un livreur Tara). */
  async release(tx: Tx, order: Order, reason: string): Promise<void> {
    if (!order.agencyId || order.agencyHold <= 0) return;
    // Déjà prise à la fin de la course : rien à rendre.
    if (await tx.journalEntry.findUnique({ where: { idempotencyKey: settleKey(order) } })) return;
    await this.ledger.post(tx, {
      kind: 'AGENCY_SHARE_RELEASED',
      description: `Part mise de côté rendue : ${reason} (${order.reference})`,
      idempotencyKey: `order:${order.id}:agency-release`,
      orderId: order.id,
      postings: [
        { account: agencyReserved(order.agencyId), amount: order.agencyHold },
        { account: agencyWallet(order.agencyId), amount: -order.agencyHold },
      ],
    });
  }

  /**
   * Fin d'une course faite par un livreur de l'agence : remplace le partage livreur et Tara.
   * Renvoie false si la course n'est pas réglée ici (course de Tara).
   */
  async settle(tx: Tx, order: Order, riderId: string, orderSum: OrderSum): Promise<boolean> {
    const agencyId = await this.agencyOfRider(tx, order, riderId);
    if (!agencyId) {
      if (order.agencyId) await this.release(tx, order, 'course faite par un livreur Tara');
      return false;
    }
    const total = order.totalPrice;
    const cash = Math.max(0, await orderSum(agencyCash(agencyId).code));
    const online = total - cash;
    const share = agencyTaraShare(total, order.agencyShareBps);
    const sms = order.agencySmsFee;
    const paymentFees = await this.uncoveredPaymentFees(tx, order.id);
    // Ce que la course apporte à l'agence : la part payée en ligne et ce qu'elle a mis de côté.
    const funds = online + order.agencyHold;
    let left = funds;
    const take = (amount: number): number => {
      const part = Math.max(0, Math.min(amount, left));
      left -= part;
      return part;
    };
    const shareTaken = take(share);
    const smsTaken = take(sms);
    const feesTaken = take(paymentFees);
    const waived = share + sms + paymentFees - (shareTaken + smsTaken + feesTaken);
    if (waived > 0) {
      this.logger.warn(`Course ${order.reference} : ${waived} F de la part de Tara non pris`);
    }
    const postings: PostingInput[] = [
      { account: PLATFORM_ACCOUNTS.ordersPrepaid, amount: total },
      { account: agencyCash(agencyId), amount: -cash },
      { account: agencyReserved(agencyId), amount: order.agencyHold },
      { account: agencyWallet(agencyId), amount: -left },
      { account: PLATFORM_ACCOUNTS.commission, amount: -shareTaken },
      { account: PLATFORM_ACCOUNTS.agencySmsFees, amount: -smsTaken },
      { account: PLATFORM_ACCOUNTS.mobileMoneyFeesCharged, amount: -feesTaken },
    ];
    await this.ledger.post(tx, {
      kind: 'AGENCY_SETTLED',
      description: `Course ${order.reference} : part de l'agence versée, part de Tara prise`,
      idempotencyKey: settleKey(order),
      orderId: order.id,
      postings,
    });
    return true;
  }

  /**
   * Frais Mobile Money d'une course restés à la charge de Tara : ce que le prestataire a
   * retenu au-delà des frais déjà payés par le payeur. Le plus souvent 0.
   */
  private async uncoveredPaymentFees(tx: Tx, orderId: string): Promise<number> {
    const payments = await tx.payment.findMany({
      where: { orderId, purpose: 'DELIVERY_FEE', status: 'SUCCEEDED' },
      select: { fee: true, surcharge: true },
    });
    return payments.reduce((sum, payment) => sum + Math.max(0, payment.fee - payment.surcharge), 0);
  }
}

/** Somme signée des lignes de la commande sur un compte (fournie par l'appelant). */
export type OrderSum = (code: string) => Promise<number>;

const settleKey = (order: Pick<Order, 'id'>): string => `order:${order.id}:agency-settle`;

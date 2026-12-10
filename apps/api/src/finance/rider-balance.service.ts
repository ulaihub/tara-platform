import { Injectable, type OnModuleInit } from '@nestjs/common';
import { AppError } from '../common/errors/app-error.js';
import { cashCarried } from '../dispatch/rider-scoring.js';
import {
  OrderTransitionHooks,
  type TransitionHookContext,
} from '../events/order-transition.hooks.js';
import type { Order, Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { riderCashHeld, riderPayable } from './ledger.accounts.js';
import { LedgerService } from './ledger.service.js';

type Db = Prisma.TransactionClient | PrismaService;

/** Ce qui reste à encaisser chez le client une fois le colis enlevé. */
export function stillToCollect(
  order: Pick<Order, 'codAmount' | 'totalPrice' | 'feePaymentMethod' | 'feePayer'>,
): number {
  const feeAtPickup = order.feePayer === 'SENDER' && order.feePaymentMethod === 'CASH';
  return cashCarried(order) - (feeAtPickup ? order.totalPrice : 0);
}

/**
 * Solde prépayé du livreur (G5, décision 36). Le solde est le compte « gains dus au
 * livreur » : ses gains et ses recharges l'augmentent ; l'argent qu'il encaisse en espèces
 * en est déduit aussitôt (il garde les espèces, Tara reverse le marchand). Une course avec
 * encaissement n'est donnée qu'à un livreur dont le solde disponible couvre le montant, mis
 * de côté dès l'acceptation : le solde ne peut pas devenir négatif, aucune dette n'existe.
 */
@Injectable()
export class RiderBalanceService implements OnModuleInit {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ledger: LedgerService,
    private readonly hooks: OrderTransitionHooks,
  ) {}

  onModuleInit(): void {
    this.hooks.register('rider-balance', (context) => this.onTransition(context));
  }

  /** Solde, montants mis de côté et disponible (solde − réservé − anciennes espèces dues). */
  async overview(
    riderId: string,
    db: Db = this.prisma,
  ): Promise<{ balance: number; reserved: number; legacyCash: number; available: number }> {
    // Une requête après l'autre : `db` peut être une transaction (une seule connexion).
    const balance = await this.ledger.balance(riderPayable(riderId), db);
    const legacyCash = Math.max(0, await this.ledger.balance(riderCashHeld(riderId), db));
    const reserved = await this.reserved(riderId, db);
    return {
      balance,
      reserved,
      legacyCash,
      available: Math.max(0, balance - reserved - legacyCash),
    };
  }

  async reserved(riderId: string, db: Db = this.prisma): Promise<number> {
    const sum = await db.riderBalanceHold.aggregate({
      where: { riderId, releasedAt: null },
      _sum: { amount: true },
    });
    return sum._sum.amount ?? 0;
  }

  /** Disponible de plusieurs livreurs à la fois (choix du livreur d'une course). */
  async availableFor(riderIds: string[]): Promise<Map<string, number>> {
    if (riderIds.length === 0) return new Map();
    const balances = await this.ledger.balances([
      ...riderIds.map(riderPayable),
      ...riderIds.map(riderCashHeld),
    ]);
    const holds = await this.prisma.riderBalanceHold.groupBy({
      by: ['riderId'],
      where: { riderId: { in: riderIds }, releasedAt: null },
      _sum: { amount: true },
    });
    const reserved = new Map(holds.map((hold) => [hold.riderId, hold._sum.amount ?? 0]));
    return new Map(
      riderIds.map((id) => {
        const balance = balances.get(riderPayable(id).code) ?? 0;
        const legacy = Math.max(0, balances.get(riderCashHeld(id).code) ?? 0);
        return [id, Math.max(0, balance - (reserved.get(id) ?? 0) - legacy)];
      }),
    );
  }

  /**
   * Règle du porteur (08/12, R2) : l'argent mis de côté n'est retenu que pour une course que
   * le livreur peut encore terminer chez le client. Il lui est rendu dès qu'elle n'est plus à
   * lui (annulée, retirée, rendue, déposée au bureau, non réclamée) ou terminée.
   */
  private async onTransition({ tx, before, after, to }: TransitionHookContext): Promise<void> {
    switch (to) {
      case 'ASSIGNED':
        if (after.riderId) await this.reserve(tx, after, after.riderId);
        return;
      case 'PICKED_UP':
        // Frais payés en espèces par l'expéditeur à l'enlèvement : déjà pris sur le solde,
        // ils ne restent pas mis de côté une seconde fois (décision du 08/12).
        await this.shrinkTo(tx, after.id, stillToCollect(after));
        return;
      case 'SEARCHING_RIDER':
        // Course rendue ou retirée au livreur : son argent redevient disponible.
        if (before?.status === 'ASSIGNED') await this.release(tx, after.id);
        return;
      case 'DELIVERED':
      case 'RETURNED':
      case 'CANCELLED':
      case 'HELD_AT_OFFICE':
      case 'UNCLAIMED':
        await this.release(tx, after.id);
        return;
      default:
        return;
    }
  }

  /**
   * Après un échec de livraison, l'expéditeur (ou le support) a choisi : retour ou bureau,
   * l'argent est rendu au livreur ; nouvelle tentative, il est de nouveau mis de côté (refus
   * si le solde ne le couvre plus, comme à l'acceptation).
   */
  async onFailureDecision(
    tx: Prisma.TransactionClient,
    order: Order,
    decision: 'RETRY' | 'RETURN' | 'OFFICE',
  ): Promise<void> {
    if (decision !== 'RETRY') {
      await this.release(tx, order.id);
      return;
    }
    if (!order.riderId) return;
    const held = await tx.riderBalanceHold.findFirst({
      where: { orderId: order.id, releasedAt: null },
      select: { id: true },
    });
    if (!held) await this.reserve(tx, order, order.riderId, stillToCollect(order));
  }

  /** Met de côté l'argent à encaisser ; refuse si le solde disponible ne le couvre pas. */
  private async reserve(
    tx: Prisma.TransactionClient,
    order: Order,
    riderId: string,
    wanted = cashCarried(order),
  ): Promise<void> {
    const amount = await this.fromBalance(tx, order, riderId, wanted);
    if (amount <= 0) {
      await this.release(tx, order.id);
      return;
    }
    // Deux acceptations simultanées ne peuvent pas engager le même solde.
    await this.ledger.lock(tx, [riderPayable(riderId), riderCashHeld(riderId)]);
    await this.release(tx, order.id);
    const { available } = await this.overview(riderId, tx);
    if (available < amount) {
      throw AppError.unprocessable('RIDER_BALANCE_TOO_LOW', { available, required: amount });
    }
    await tx.riderBalanceHold.create({ data: { riderId, orderId: order.id, amount } });
  }

  /**
   * Part de l'argent à encaisser prise sur le solde du livreur (H11-3) : un livreur d'agence
   * sur une course de son agence ne répond que du contre-remboursement ; les frais en
   * espèces sont à l'agence, dont la part de Tara est déjà mise de côté (H11-2).
   */
  private async fromBalance(
    tx: Prisma.TransactionClient,
    order: Order,
    riderId: string,
    amount: number,
  ): Promise<number> {
    if (!order.agencyId) return amount;
    const rider = await tx.riderProfile.findUnique({
      where: { id: riderId },
      select: { agencyId: true },
    });
    return rider?.agencyId === order.agencyId ? Math.min(amount, order.codAmount) : amount;
  }

  /** Ramène le montant mis de côté à `amount` (jamais plus haut). */
  private async shrinkTo(tx: Prisma.TransactionClient, orderId: string, amount: number) {
    const held = await tx.riderBalanceHold.findFirst({ where: { orderId, releasedAt: null } });
    if (!held || held.amount <= amount) return;
    if (amount <= 0) {
      await this.release(tx, orderId);
      return;
    }
    await tx.riderBalanceHold.update({ where: { id: held.id }, data: { amount } });
  }

  private async release(tx: Prisma.TransactionClient, orderId: string): Promise<void> {
    await tx.riderBalanceHold.updateMany({
      where: { orderId, releasedAt: null },
      data: { releasedAt: new Date() },
    });
  }
}

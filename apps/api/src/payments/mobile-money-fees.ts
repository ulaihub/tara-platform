/**
 * Frais Mobile Money de l'agrégateur. Tara n'y ajoute rien et n'y gagne rien :
 * - à l'encaissement, le payeur (client, livreur ou agence) paie les frais de l'agrégateur en
 *   plus du montant (décision du 27/12) ; Tara les annonce avant le paiement ;
 * - au reversement (boutiques, livreurs), les frais sont retenus sur le montant envoyé, sauf
 *   au-delà du seuil de retrait gratuit du bénéficiaire.
 * Taux en points de base (600 = 6 %), réglés par MOBILE_MONEY_FEE_BPS et PAYOUT_FEE_BPS.
 */

/**
 * Taux payé en plus du montant. Un agrégateur qui ajoute lui-même ses frais (Sebpay réglé sur
 * « Client supporte les frais ») : son taux tel quel. Un agrégateur qui les retient sur ce qu'il
 * encaisse : un peu plus, pour que Tara garde le montant entier une fois les frais retenus.
 */
export function payerFeeBps(bps: number, addedByProvider: boolean): number {
  if (bps <= 0) return 0;
  return addedByProvider ? bps : Math.ceil((bps * 10_000) / (10_000 - bps));
}

/** Frais payés en plus de ce montant, au taux de `payerFeeBps` ; arrondi supérieur. */
export function payerFee(amount: number, payerBps: number): number {
  if (payerBps <= 0 || amount <= 0) return 0;
  return Math.ceil((amount * payerBps) / 10_000);
}

/**
 * Frais retenus sur un reversement : le prestataire ajoute `bps` du montant envoyé
 * (montant − frais) ; Tara ne paie rien de plus que ce que le bénéficiaire a demandé.
 */
export function payoutCharge(amount: number, bps: number): number {
  if (bps <= 0 || amount <= 0) return 0;
  return Math.ceil((amount * bps) / (10_000 + bps));
}

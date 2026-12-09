-- Virements « Recettes Tara » (H11a). Migration séparée : la valeur PLATFORM du type
-- payout_beneficiary n'est utilisable qu'après validation de la migration qui la crée.

-- Un virement de la part de Tara n'a ni marchand, ni livreur, ni client.
ALTER TABLE "payouts" DROP CONSTRAINT payouts_beneficiary_consistent;
ALTER TABLE "payouts" ADD CONSTRAINT payouts_beneficiary_consistent CHECK (
  (beneficiary = 'MERCHANT' AND merchant_id IS NOT NULL AND rider_id IS NULL AND user_id IS NULL)
  OR (beneficiary = 'RIDER' AND rider_id IS NOT NULL AND merchant_id IS NULL AND user_id IS NULL)
  OR (beneficiary = 'CUSTOMER' AND user_id IS NOT NULL AND merchant_id IS NULL AND rider_id IS NULL)
  OR (beneficiary = 'PLATFORM' AND merchant_id IS NULL AND rider_id IS NULL AND user_id IS NULL)
);

-- Un seul virement « Recettes Tara » en cours à la fois : jamais deux envois de la même part.
CREATE UNIQUE INDEX payouts_one_open_platform ON "payouts" (beneficiary)
  WHERE beneficiary = 'PLATFORM' AND status IN ('PENDING', 'AWAITING_APPROVAL', 'PROCESSING');

-- Montants jamais négatifs.
ALTER TABLE "revenue_sweeps" ADD CONSTRAINT revenue_sweeps_amounts_positive
  CHECK (amount >= 0 AND owed_to_others >= 0);

-- Réglage unique.
ALTER TABLE "revenue_sweep_settings" ADD CONSTRAINT revenue_sweep_settings_single CHECK (id = 1);

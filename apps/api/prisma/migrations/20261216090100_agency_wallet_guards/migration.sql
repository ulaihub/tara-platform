-- Garde-fous du compte des agences (H11-2). Migration séparée : les valeurs ajoutées aux
-- types énumérés ne sont utilisables qu'après validation de la migration qui les crée.

-- Bénéficiaire d'un reversement : exactement un, cohérent avec son type (AGENCY ajouté).
ALTER TABLE "payouts" DROP CONSTRAINT payouts_beneficiary_consistent;
ALTER TABLE "payouts" ADD CONSTRAINT payouts_beneficiary_consistent CHECK (
  (beneficiary = 'MERCHANT' AND merchant_id IS NOT NULL AND rider_id IS NULL AND user_id IS NULL AND agency_id IS NULL)
  OR (beneficiary = 'RIDER' AND rider_id IS NOT NULL AND merchant_id IS NULL AND user_id IS NULL AND agency_id IS NULL)
  OR (beneficiary = 'CUSTOMER' AND user_id IS NOT NULL AND merchant_id IS NULL AND rider_id IS NULL AND agency_id IS NULL)
  OR (beneficiary = 'PLATFORM' AND merchant_id IS NULL AND rider_id IS NULL AND user_id IS NULL AND agency_id IS NULL)
  OR (beneficiary = 'AGENCY' AND agency_id IS NOT NULL AND merchant_id IS NULL AND rider_id IS NULL AND user_id IS NULL)
);

-- Un seul retrait en cours par agence.
CREATE UNIQUE INDEX payouts_one_open_per_agency ON "payouts" (agency_id)
  WHERE agency_id IS NOT NULL AND status IN ('PENDING', 'AWAITING_APPROVAL', 'PROCESSING');

-- Montants des courses d'agence jamais négatifs.
ALTER TABLE "orders" ADD CONSTRAINT orders_agency_amounts_valid CHECK (
  agency_share_bps BETWEEN 0 AND 10000 AND agency_sms_fee >= 0 AND agency_hold >= 0
);

-- Aucun solde négatif sur les comptes d'une agence (décision du 09/12 : aucune dette
-- possible). Contrôlé à la validation de la transaction, après toutes les lignes de
-- l'écriture : même un code fautif ou une requête à la main ne peut pas la mettre en dette.
CREATE OR REPLACE FUNCTION tara_ledger_check_agency_not_negative() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE
  account RECORD;
  total BIGINT;
BEGIN
  SELECT id, code, type, owner_type INTO account FROM ledger_accounts WHERE id = NEW.account_id;
  IF account.owner_type <> 'AGENCY' THEN
    RETURN NULL;
  END IF;
  SELECT COALESCE(SUM(amount), 0) INTO total FROM ledger_postings WHERE account_id = NEW.account_id;
  -- Passif (compte, part mise de côté) : solde au crédit ; actif (espèces) : au débit.
  IF (account.type = 'LIABILITY' AND total > 0) OR (account.type = 'ASSET' AND total < 0) THEN
    RAISE EXCEPTION 'Solde négatif interdit sur le compte d''agence % (%)', account.code, total
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NULL;
END;
$$;

CREATE CONSTRAINT TRIGGER ledger_postings_agency_not_negative
  AFTER INSERT ON "ledger_postings"
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION tara_ledger_check_agency_not_negative();

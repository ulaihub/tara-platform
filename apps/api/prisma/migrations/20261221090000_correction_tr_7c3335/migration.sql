-- Correction unique, validée par le porteur le 15/12 : la course d'essai TR-7C3335 a été
-- annulée après l'enlèvement alors que le destinataire avait déjà payé les 1 000 F de
-- livraison en espèces au livreur (pris sur le solde du livreur le 24/11). L'annulation les a
-- versés sur le solde Tara de l'expéditeur, qui ne les avait jamais payés. Cette écriture les
-- reprend à l'expéditeur et les rend au livreur ; le livreur rend les espèces au destinataire.
-- Le journal n'est jamais modifié : on ajoute une écriture. Sans effet sur toute autre base
-- (l'écriture d'annulation visée n'y existe pas) et une seule fois (clé unique).
DO $$
DECLARE
  released  journal_entries%ROWTYPE;
  sender    UUID;
  rider     UUID;
  entry     UUID := gen_random_uuid();
BEGIN
  SELECT * INTO released FROM journal_entries
   WHERE id = '01a27a52-8728-731a-b90d-4e7570a2c8c0' AND kind = 'ORDER_RELEASED';
  IF NOT FOUND THEN RETURN; END IF;
  IF EXISTS (SELECT 1 FROM journal_entries WHERE idempotency_key = 'correction:TR-7C3335:release') THEN
    RETURN;
  END IF;
  SELECT id INTO sender FROM ledger_accounts
   WHERE code = 'customer:01a2093e-e528-75d7-86e6-1067f62100f5:wallet';
  SELECT id INTO rider FROM ledger_accounts
   WHERE code = 'rider:01a1d619-7947-7131-8cc3-333a13056512:payable';
  IF sender IS NULL OR rider IS NULL THEN RETURN; END IF;

  INSERT INTO journal_entries (id, kind, description, idempotency_key, order_id)
  VALUES (entry, 'ADJUSTMENT',
          'Correction TR-7C3335 : frais payés par le destinataire, repris à l''expéditeur et rendus au livreur',
          'correction:TR-7C3335:release', released.order_id);
  INSERT INTO ledger_postings (id, entry_id, account_id, amount) VALUES
    (gen_random_uuid(), entry, sender, 1000),
    (gen_random_uuid(), entry, rider, -1000);
END $$;

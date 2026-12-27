-- Frais annoncés au payeur et ajoutés par l'agrégateur lui-même : Tara reçoit le montant entier.
ALTER TABLE "payments" ADD COLUMN "payer_fee" INTEGER NOT NULL DEFAULT 0;

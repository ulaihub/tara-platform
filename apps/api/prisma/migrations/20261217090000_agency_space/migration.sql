-- Espace agence (H11-4) : l'agence reconnaît ses livreurs avant la validation par Tara,
-- attestation « je vérifie les pièces de mes livreurs », alerte de solde bas.

-- AlterTable
ALTER TABLE "agencies" ADD COLUMN     "riders_attested_at" TIMESTAMPTZ(3),
ADD COLUMN     "low_balance_alerted_at" TIMESTAMPTZ(3);

-- AlterTable
ALTER TABLE "rider_profiles" ADD COLUMN     "agency_vouched_at" TIMESTAMPTZ(3),
ADD COLUMN     "agency_vouched_by_phone" TEXT;

-- Livreurs d'agence déjà décidés par Tara avant ce lot : rien ne change pour eux
-- (accord du 10/12) ; seuls ceux encore en attente passent d'abord par leur agence.
UPDATE "rider_profiles"
SET "agency_vouched_at" = COALESCE("approved_at", "updated_at")
WHERE "agency_id" IS NOT NULL AND "status" <> 'PENDING';

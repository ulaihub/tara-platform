-- CreateEnum
CREATE TYPE "agency_status" AS ENUM ('ACTIVE', 'SUSPENDED');

-- AlterTable
ALTER TABLE "merchant_profiles" ADD COLUMN     "agency_id" UUID;

-- AlterTable
ALTER TABLE "rider_profiles" ADD COLUMN     "agency_id" UUID;

-- CreateTable
CREATE TABLE "agencies" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "tara_share_bps" INTEGER NOT NULL DEFAULT 2000,
    "status" "agency_status" NOT NULL DEFAULT 'ACTIVE',
    "manager_name" TEXT NOT NULL,
    "manager_phone" TEXT NOT NULL,
    "rccm" TEXT,
    "niu" TEXT,
    "address" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "agencies_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "agencies_code_key" ON "agencies"("code");

-- CreateIndex
CREATE INDEX "merchant_profiles_agency_id_idx" ON "merchant_profiles"("agency_id");

-- CreateIndex
CREATE INDEX "rider_profiles_agency_id_idx" ON "rider_profiles"("agency_id");

-- AddForeignKey
ALTER TABLE "merchant_profiles" ADD CONSTRAINT "merchant_profiles_agency_id_fkey" FOREIGN KEY ("agency_id") REFERENCES "agencies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rider_profiles" ADD CONSTRAINT "rider_profiles_agency_id_fkey" FOREIGN KEY ("agency_id") REFERENCES "agencies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Agences partenaires (H11-1) : garde-fous en base.
-- Code « ABC-2345 » : 3 lettres et 4 chiffres, sans O, 0, I ni 1 (pas de confusion à la saisie).
ALTER TABLE "agencies" ADD CONSTRAINT agencies_code_format
  CHECK (code ~ '^[A-HJ-NP-Z]{3}-[2-9]{4}$');
-- Part de Tara entre 0 et 100 %.
ALTER TABLE "agencies" ADD CONSTRAINT agencies_tara_share_range
  CHECK (tara_share_bps BETWEEN 0 AND 10000);
-- Nom non vide.
ALTER TABLE "agencies" ADD CONSTRAINT agencies_name_not_blank CHECK (length(btrim(name)) > 0);
-- Téléphone du responsable au format international camerounais.
ALTER TABLE "agencies" ADD CONSTRAINT agencies_manager_phone_format
  CHECK (manager_phone ~ '^\+237[0-9]{9}$');

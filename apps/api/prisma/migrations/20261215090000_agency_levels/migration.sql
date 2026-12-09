-- CreateEnum
CREATE TYPE "agency_document_type" AS ENUM ('MANAGER_ID', 'LOCATION_PLAN', 'PARTNERSHIP_CONTRACT', 'RIDER_LIST', 'RCCM', 'NIU', 'TAX_COMPLIANCE', 'BUSINESS_LICENSE', 'OFFICE_PROOF', 'BANK_DETAILS', 'MERCHANT_MOBILE_MONEY');

-- AlterEnum
BEGIN;
CREATE TYPE "agency_status_new" AS ENUM ('PENDING', 'STARTER', 'VERIFIED', 'SUSPENDED');
ALTER TABLE "public"."agencies" ALTER COLUMN "status" DROP DEFAULT;
ALTER TABLE "agencies" ALTER COLUMN "status" TYPE "agency_status_new" -- Les agences déjà créées repassent « en attente » (pièces à fournir, accord du 09/12).
USING ((CASE WHEN "status"::text = 'SUSPENDED' THEN 'SUSPENDED' ELSE 'PENDING' END)::"agency_status_new");
ALTER TYPE "agency_status" RENAME TO "agency_status_old";
ALTER TYPE "agency_status_new" RENAME TO "agency_status";
DROP TYPE "public"."agency_status_old";
ALTER TABLE "agencies" ALTER COLUMN "status" SET DEFAULT 'PENDING';
COMMIT;

-- AlterEnum
ALTER TYPE "media_kind" ADD VALUE 'AGENCY_DOCUMENT';

-- AlterEnum
ALTER TYPE "otp_purpose" ADD VALUE 'AGENCY_PORTAL';

-- AlterTable
ALTER TABLE "agencies" ADD COLUMN     "extended_at" TIMESTAMPTZ(3),
ADD COLUMN     "extension_reason" TEXT,
ADD COLUMN     "level_changed_at" TIMESTAMPTZ(3),
ADD COLUMN     "level_changed_by_id" UUID,
ADD COLUMN     "papers_alert_stage" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "papers_due_at" TIMESTAMPTZ(3),
ADD COLUMN     "self_registered" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "starter_at" TIMESTAMPTZ(3),
ADD COLUMN     "verified_at" TIMESTAMPTZ(3),
ALTER COLUMN "status" SET DEFAULT 'PENDING';

-- AlterTable
ALTER TABLE "media_files" ALTER COLUMN "owner_id" DROP NOT NULL;

-- CreateTable
CREATE TABLE "agency_documents" (
    "id" UUID NOT NULL,
    "agency_id" UUID NOT NULL,
    "type" "agency_document_type" NOT NULL,
    "storage_key" TEXT NOT NULL,
    "status" "kyc_document_status" NOT NULL DEFAULT 'PENDING',
    "expires_on" DATE,
    "uploaded_by_id" UUID,
    "reviewed_by_id" UUID,
    "reviewed_at" TIMESTAMPTZ(3),
    "rejection_reason" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "agency_documents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "agency_settings" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "starter_max_riders" INTEGER NOT NULL DEFAULT 5,
    "starter_max_merchants" INTEGER NOT NULL DEFAULT 10,
    "starter_daily_cash_limit" INTEGER NOT NULL DEFAULT 150000,
    "starter_withdrawals_per_week" INTEGER NOT NULL DEFAULT 1,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "agency_settings_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "agency_documents_agency_id_type_idx" ON "agency_documents"("agency_id", "type");

-- CreateIndex
CREATE INDEX "agency_documents_status_expires_on_idx" ON "agency_documents"("status", "expires_on");

-- CreateIndex
CREATE INDEX "agencies_manager_phone_idx" ON "agencies"("manager_phone");

-- AddForeignKey
ALTER TABLE "agencies" ADD CONSTRAINT "agencies_level_changed_by_id_fkey" FOREIGN KEY ("level_changed_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "agency_documents" ADD CONSTRAINT "agency_documents_agency_id_fkey" FOREIGN KEY ("agency_id") REFERENCES "agencies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "agency_documents" ADD CONSTRAINT "agency_documents_uploaded_by_id_fkey" FOREIGN KEY ("uploaded_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "agency_documents" ADD CONSTRAINT "agency_documents_reviewed_by_id_fkey" FOREIGN KEY ("reviewed_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- Agences partenaires, niveaux (H11-1b) : garde-fous en base.
ALTER TABLE "agency_settings" ADD CONSTRAINT agency_settings_single_row CHECK (id = 1);
ALTER TABLE "agency_settings" ADD CONSTRAINT agency_settings_limits_positive CHECK (
  starter_max_riders >= 0 AND starter_max_merchants >= 0
  AND starter_daily_cash_limit >= 0 AND starter_withdrawals_per_week >= 0);
ALTER TABLE "agencies" ADD CONSTRAINT agencies_papers_alert_stage_range
  CHECK (papers_alert_stage BETWEEN 0 AND 4);
-- Prolongation toujours accompagnée de son motif.
ALTER TABLE "agencies" ADD CONSTRAINT agencies_extension_reason
  CHECK ((extended_at IS NULL) = (extension_reason IS NULL));
-- Une pièce refusée a toujours un motif.
ALTER TABLE "agency_documents" ADD CONSTRAINT agency_documents_rejection_reason
  CHECK (status <> 'REJECTED' OR length(btrim(coalesce(rejection_reason, ''))) > 0);
INSERT INTO "agency_settings" (id, updated_at) VALUES (1, CURRENT_TIMESTAMP);

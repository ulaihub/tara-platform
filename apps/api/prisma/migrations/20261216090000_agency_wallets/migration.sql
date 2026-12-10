-- AlterEnum
ALTER TYPE "journal_entry_kind" ADD VALUE 'AGENCY_SHARE_HELD';
ALTER TYPE "journal_entry_kind" ADD VALUE 'AGENCY_SHARE_RELEASED';
ALTER TYPE "journal_entry_kind" ADD VALUE 'AGENCY_SETTLED';

-- AlterEnum
ALTER TYPE "ledger_owner_type" ADD VALUE 'AGENCY';

-- AlterEnum
ALTER TYPE "payment_purpose" ADD VALUE 'AGENCY_TOPUP';

-- AlterEnum
ALTER TYPE "payout_beneficiary" ADD VALUE 'AGENCY';

-- AlterTable
ALTER TABLE "agencies" ADD COLUMN     "payout_operator" "mobile_money_operator",
ADD COLUMN     "payout_phone" TEXT,
ADD COLUMN     "payout_phone_changed_at" TIMESTAMPTZ(3),
ADD COLUMN     "pin_failed_attempts" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "pin_hash" TEXT,
ADD COLUMN     "pin_locked_until" TIMESTAMPTZ(3);

-- AlterTable
ALTER TABLE "agency_settings" ADD COLUMN     "sms_fee_per_order" INTEGER NOT NULL DEFAULT 50;

-- AlterTable
ALTER TABLE "orders" ADD COLUMN     "agency_hold" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "agency_id" UUID,
ADD COLUMN     "agency_share_bps" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "agency_sms_fee" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "payments" ADD COLUMN     "agency_id" UUID;

-- AlterTable
ALTER TABLE "payouts" ADD COLUMN     "agency_id" UUID;

-- CreateIndex
CREATE INDEX "orders_agency_id_created_at_idx" ON "orders"("agency_id", "created_at");

-- AddForeignKey
ALTER TABLE "orders" ADD CONSTRAINT "orders_agency_id_fkey" FOREIGN KEY ("agency_id") REFERENCES "agencies"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payments" ADD CONSTRAINT "payments_agency_id_fkey" FOREIGN KEY ("agency_id") REFERENCES "agencies"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payouts" ADD CONSTRAINT "payouts_agency_id_fkey" FOREIGN KEY ("agency_id") REFERENCES "agencies"("id") ON DELETE SET NULL ON UPDATE CASCADE;


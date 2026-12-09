-- CreateEnum
CREATE TYPE "revenue_sweep_status" AS ENUM ('SENT', 'NOTHING_DUE', 'TOO_SMALL', 'NOT_COVERED', 'PAUSED', 'NOT_CONFIGURED');

-- AlterEnum
ALTER TYPE "payout_beneficiary" ADD VALUE 'PLATFORM';

-- CreateTable
CREATE TABLE "revenue_sweeps" (
    "id" UUID NOT NULL,
    "week" TEXT NOT NULL,
    "period_end" TIMESTAMPTZ(3) NOT NULL,
    "status" "revenue_sweep_status" NOT NULL,
    "due" INTEGER NOT NULL,
    "amount" INTEGER NOT NULL DEFAULT 0,
    "mobile_money_balance" INTEGER NOT NULL,
    "owed_to_others" INTEGER NOT NULL,
    "payout_id" UUID,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "revenue_sweeps_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "revenue_sweep_settings" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "paused" BOOLEAN NOT NULL DEFAULT false,
    "updated_by_id" UUID,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "revenue_sweep_settings_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "revenue_sweeps_week_key" ON "revenue_sweeps"("week");

-- CreateIndex
CREATE UNIQUE INDEX "revenue_sweeps_payout_id_key" ON "revenue_sweeps"("payout_id");

-- AddForeignKey
ALTER TABLE "revenue_sweeps" ADD CONSTRAINT "revenue_sweeps_payout_id_fkey" FOREIGN KEY ("payout_id") REFERENCES "payouts"("id") ON DELETE SET NULL ON UPDATE CASCADE;

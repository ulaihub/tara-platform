-- Protections du téléphone (L10) : dernier contrôle Google Play Integrity de chaque compte.

-- CreateEnum
CREATE TYPE "DeviceVerdict" AS ENUM ('OK', 'DEVICE_MODIFIED', 'APP_NOT_FROM_PLAY', 'INVALID', 'UNVERIFIED');

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "device_verdict" "DeviceVerdict",
ADD COLUMN     "device_checked_at" TIMESTAMPTZ(3),
ADD COLUMN     "device_check_app" TEXT;

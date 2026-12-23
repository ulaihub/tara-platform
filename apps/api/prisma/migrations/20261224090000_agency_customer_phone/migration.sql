-- Contact du destinataire : numéro du service client de l'agence (choisi par elle, public) et
-- agence du livreur figée sur la course quand il l'accepte.
ALTER TABLE "agencies" ADD COLUMN "customer_phone" TEXT;

ALTER TABLE "orders" ADD COLUMN "rider_agency_id" UUID;
ALTER TABLE "orders" ADD CONSTRAINT "orders_rider_agency_id_fkey"
  FOREIGN KEY ("rider_agency_id") REFERENCES "agencies"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Courses déjà confiées : l'agence actuelle du livreur (la seule connue).
UPDATE "orders" SET "rider_agency_id" = "rider_profiles"."agency_id"
  FROM "rider_profiles"
 WHERE "orders"."rider_id" = "rider_profiles"."id" AND "rider_profiles"."agency_id" IS NOT NULL;

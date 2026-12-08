-- R3 : remise toujours avec le code ; heure d'arrivée chez le destinataire (attente de
-- 10 minutes avant « Livraison impossible » pour un client absent).
ALTER TABLE "orders" ADD COLUMN "arrived_dropoff_at" TIMESTAMPTZ(3);

-- R1 : raison codée d'un paiement échoué (message clair « solde insuffisant »).
CREATE TYPE "payment_failure_code" AS ENUM ('INSUFFICIENT_FUNDS', 'OPERATOR_REFUSED', 'DECLINED', 'EXPIRED', 'UNKNOWN');
ALTER TABLE "payments" ADD COLUMN "failure_code" "payment_failure_code";

-- Échecs déjà enregistrés : raison déduite du texte gardé.
UPDATE "payments"
   SET "failure_code" = CASE
         WHEN "failure_reason" ILIKE '%opérateur%' AND "failure_reason" ILIKE '%refus%'
           THEN 'OPERATOR_REFUSED'::"payment_failure_code"
         WHEN "failure_reason" ILIKE '%insuffisant%' THEN 'INSUFFICIENT_FUNDS'::"payment_failure_code"
         WHEN "failure_reason" ILIKE '%délai%' THEN 'EXPIRED'::"payment_failure_code"
         WHEN "failure_reason" = 'Refusé par le payeur' THEN 'DECLINED'::"payment_failure_code"
         ELSE 'UNKNOWN'::"payment_failure_code"
       END
 WHERE "status" = 'FAILED';

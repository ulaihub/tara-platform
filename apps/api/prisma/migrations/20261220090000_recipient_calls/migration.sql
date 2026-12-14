-- A2 : appels gratuits avec le destinataire (sans compte : accès par le lien de suivi).
ALTER TABLE "order_calls" ADD COLUMN "callee_role" "actor_role" NOT NULL DEFAULT 'SENDER';
UPDATE "order_calls" SET "callee_role" = 'RIDER' WHERE "caller_role" = 'SENDER';
ALTER TABLE "order_calls" ALTER COLUMN "caller_id" DROP NOT NULL;
ALTER TABLE "order_calls" ALTER COLUMN "callee_id" DROP NOT NULL;
-- Une personne sans compte est toujours le destinataire, et inversement.
ALTER TABLE "order_calls" ADD CONSTRAINT "order_calls_parties_check" CHECK (
  ("caller_id" IS NULL) = ("caller_role" = 'RECIPIENT')
  AND ("callee_id" IS NULL) = ("callee_role" = 'RECIPIENT')
  AND "caller_role" <> "callee_role"
);

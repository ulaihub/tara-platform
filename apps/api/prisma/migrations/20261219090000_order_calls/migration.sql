-- A1 : appels gratuits par internet entre l'expéditeur et le livreur (trace seulement).
CREATE TYPE "call_status" AS ENUM ('RINGING', 'ONGOING', 'ENDED', 'MISSED', 'DECLINED', 'FAILED');

CREATE TABLE "order_calls" (
    "id" UUID NOT NULL,
    "order_id" UUID NOT NULL,
    "caller_id" UUID NOT NULL,
    "caller_role" "actor_role" NOT NULL,
    "callee_id" UUID NOT NULL,
    "status" "call_status" NOT NULL DEFAULT 'RINGING',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "answered_at" TIMESTAMPTZ(3),
    "ended_at" TIMESTAMPTZ(3),

    CONSTRAINT "order_calls_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "order_calls_order_id_created_at_idx" ON "order_calls"("order_id", "created_at");
CREATE INDEX "order_calls_status_created_at_idx" ON "order_calls"("status", "created_at");

ALTER TABLE "order_calls" ADD CONSTRAINT "order_calls_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "order_calls" ADD CONSTRAINT "order_calls_caller_id_fkey" FOREIGN KEY ("caller_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "order_calls" ADD CONSTRAINT "order_calls_callee_id_fkey" FOREIGN KEY ("callee_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

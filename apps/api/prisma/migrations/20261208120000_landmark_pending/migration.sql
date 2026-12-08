-- Repères proposés par les livreurs : en attente de l'équipe, inactifs tant qu'ils ne sont pas validés.
ALTER TABLE "landmarks" ADD COLUMN "pending" BOOLEAN NOT NULL DEFAULT false;

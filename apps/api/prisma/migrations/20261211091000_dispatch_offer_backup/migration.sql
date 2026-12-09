-- R12 : offre « en renfort » (voiture sur une course moto), refus sans effet sur la fiabilité.
ALTER TABLE "dispatch_offers" ADD COLUMN "backup" BOOLEAN NOT NULL DEFAULT false;

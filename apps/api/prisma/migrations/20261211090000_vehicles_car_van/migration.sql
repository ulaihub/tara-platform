-- R12 : livreurs en voiture et en utilitaire (fourgon, camionnette jusqu'à 3,5 t).
ALTER TYPE "vehicle_type" ADD VALUE 'VAN';
ALTER TYPE "kyc_document_type" ADD VALUE 'DRIVING_LICENSE_B';
ALTER TYPE "kyc_document_type" ADD VALUE 'TECHNICAL_INSPECTION';
ALTER TYPE "kyc_document_type" ADD VALUE 'GOODS_INSURANCE';

-- Repères importés d'OpenStreetMap : leur identifiant OSM rend l'import relançable sans doublon.
ALTER TABLE "landmarks" ADD COLUMN "osm_id" TEXT;
CREATE UNIQUE INDEX "landmarks_osm_id_key" ON "landmarks"("osm_id");

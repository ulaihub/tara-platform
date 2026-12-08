import type { PrismaClient } from '../generated/prisma/client.js';

/** Un lieu tiré d'OpenStreetMap (fichier `prisma/data/douala-reperes-osm.json`). */
export interface OsmLandmark {
  /** « node/123 », « way/456 » : identifiant stable d'OpenStreetMap. */
  osmId: string;
  category: string;
  name: string;
  latitude: number;
  longitude: number;
}

/**
 * Ajoute les repères OpenStreetMap à la table des repères, relançable sans doublon :
 * - un repère déjà importé (même identifiant OSM) n'est jamais modifié, même retiré par l'équipe ;
 * - les repères ajoutés à la main par l'équipe ne sont jamais touchés, et un lieu OSM du même nom
 *   à moins de 150 m d'un repère de l'équipe n'est pas ajouté (l'équipe l'a déjà placé) ;
 * - seuls les lieux dans la zone desservie de la ville sont gardés.
 * Rend le nombre de repères ajoutés.
 */
export async function importOsmLandmarks(
  prisma: Pick<PrismaClient, '$executeRaw'>,
  items: readonly OsmLandmark[],
  city = 'Douala',
): Promise<number> {
  const rows = items
    .filter((item) => item.osmId && item.name.trim().length >= 3)
    .map(({ osmId, name, latitude, longitude }) => ({
      osmId,
      name: name.trim(),
      latitude,
      longitude,
    }));
  if (rows.length === 0) return 0;
  return prisma.$executeRaw`
    INSERT INTO landmarks (id, name, city, latitude, longitude, active, osm_id, updated_at)
    SELECT gen_random_uuid(), item.name, ${city}, item.latitude, item.longitude, true, item."osmId", now()
      FROM json_to_recordset(${JSON.stringify(rows)}::json)
           AS item("osmId" text, name text, latitude float8, longitude float8)
     WHERE EXISTS (
             SELECT 1 FROM zones z
              WHERE z.city = ${city} AND z.kind = 'SERVICE_AREA' AND z.active
                AND ST_Covers(z.area, ST_SetSRID(ST_MakePoint(item.longitude, item.latitude), 4326)::geography))
       AND NOT EXISTS (
             SELECT 1 FROM landmarks l
              WHERE l.city = ${city} AND l.osm_id IS NULL AND lower(l.name) = lower(item.name)
                AND ST_DWithin(ST_SetSRID(ST_MakePoint(l.longitude, l.latitude), 4326)::geography,
                               ST_SetSRID(ST_MakePoint(item.longitude, item.latitude), 4326)::geography, 150))
    ON CONFLICT (osm_id) DO NOTHING`;
}

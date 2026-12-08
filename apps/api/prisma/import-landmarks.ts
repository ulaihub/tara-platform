import 'dotenv/config';
import { readFileSync } from 'node:fs';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../src/generated/prisma/client.js';
import { importOsmLandmarks, type OsmLandmark } from '../src/geo/landmarks-import.js';

/**
 * Pré-remplit les repères de Douala avec les lieux connus d'OpenStreetMap (marchés, carrefours,
 * écoles, églises, pharmacies…) : `pnpm --filter @tara/api db:landmarks`. Sans Internet : les
 * données sont dans `prisma/data/douala-reperes-osm.json` (© contributeurs OpenStreetMap, ODbL).
 * Relançable : rien n'est ajouté deux fois, les repères de l'équipe ne sont jamais touchés.
 */
const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env['DATABASE_URL'] ?? '' }),
});

const file = JSON.parse(
  readFileSync(new URL('./data/douala-reperes-osm.json', import.meta.url), 'utf8'),
) as { items: OsmLandmark[] };

try {
  const added = await importOsmLandmarks(prisma, file.items);
  console.log(
    `Repères OpenStreetMap : ${added} ajouté(s) sur ${file.items.length} dans le fichier`,
  );
} finally {
  await prisma.$disconnect();
}

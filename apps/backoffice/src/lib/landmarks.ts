import type { LandmarkList } from './schemas';

/** Repères listés à la fois : au-delà, la recherche affine (plus de 900 avec OpenStreetMap). */
export const LIST_LIMIT = 150;

/** Sans accents ni majuscules : « ecole » trouve « École ». */
function fold(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

/** Repères dont le nom contient la recherche (tous si elle est vide). */
export function filterLandmarks(
  items: LandmarkList['items'],
  query: string,
): LandmarkList['items'] {
  const wanted = fold(query.trim());
  return wanted ? items.filter((item) => fold(item.name).includes(wanted)) : items;
}

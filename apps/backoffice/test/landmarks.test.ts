import { describe, expect, it } from 'vitest';
import { filterLandmarks } from '@/lib/landmarks';

const items = [
  { id: '1', name: 'École Renaissance', latitude: 4.05, longitude: 9.7 },
  { id: '2', name: 'Marché Mboppi', latitude: 4.05, longitude: 9.71 },
];

describe('recherche des repères', () => {
  it('sans accents ni majuscules, tout si la recherche est vide', () => {
    expect(filterLandmarks(items, 'ecole').map((i) => i.id)).toEqual(['1']);
    expect(filterLandmarks(items, ' MBOPPI ').map((i) => i.id)).toEqual(['2']);
    expect(filterLandmarks(items, '')).toHaveLength(2);
  });
});

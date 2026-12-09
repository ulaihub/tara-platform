import { AGENCY_CODE_PATTERN, newAgencyCode, normalizeAgencyCode } from './agency-code.js';

describe('codes d’agence (H11-1)', () => {
  it('tire des codes au bon format, sans caractère qui se confond', () => {
    for (let i = 0; i < 500; i++) {
      const code = newAgencyCode();
      expect(code).toMatch(AGENCY_CODE_PATTERN);
      expect(code).not.toMatch(/[O0I1]/);
    }
  });

  it('accepte une saisie souple et refuse le reste', () => {
    expect(normalizeAgencyCode(' kmr 4825 ')).toBe('KMR-4825');
    expect(normalizeAgencyCode('KMR-4825')).toBe('KMR-4825');
    expect(normalizeAgencyCode('kmr_4825')).toBe('KMR-4825');
    expect(normalizeAgencyCode('KMR-482')).toBeNull();
    expect(normalizeAgencyCode('KOR-4825')).toBeNull();
    expect(normalizeAgencyCode('KMR-4805')).toBeNull();
    expect(normalizeAgencyCode('')).toBeNull();
  });
});

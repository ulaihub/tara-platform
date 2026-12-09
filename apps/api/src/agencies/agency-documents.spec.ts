import {
  LEVEL_1_REQUIREMENTS,
  LEVEL_2_REQUIREMENTS,
  missingRequirements,
  papersStage,
  starterDay,
} from './agency-documents.js';

const at = new Date('2026-12-01T08:00:00Z');
const doc = (type: string, status = 'APPROVED') =>
  ({ type, status, createdAt: at }) as Parameters<typeof missingRequirements>[1][number];
const day = (n: number) => new Date(at.getTime() + n * 86_400_000);

describe('Pièces des agences (H11-1b)', () => {
  it('l’une des pièces au choix suffit (ACF ou patente, RIB ou Mobile Money)', () => {
    const docs = [doc('RCCM'), doc('NIU'), doc('BUSINESS_LICENSE'), doc('OFFICE_PROOF')];
    expect(missingRequirements(LEVEL_2_REQUIREMENTS, docs)).toEqual([
      'RIB de l’entreprise ou Compte Mobile Money marchand',
    ]);
    expect(
      missingRequirements(LEVEL_2_REQUIREMENTS, [...docs, doc('MERCHANT_MOBILE_MONEY')]),
    ).toEqual([]);
  });

  it('seules les pièces validées comptent', () => {
    const docs = [doc('MANAGER_ID', 'PENDING'), doc('LOCATION_PLAN', 'REJECTED')];
    expect(missingRequirements(LEVEL_1_REQUIREMENTS, docs)).toHaveLength(4);
    expect(missingRequirements(LEVEL_1_REQUIREMENTS, [doc('MANAGER_ID', 'EXPIRED')])).toContain(
      'CNI du gérant',
    );
  });

  it('étapes des alertes : jours 20, 27, 30 et 60', () => {
    const due = day(30);
    expect(papersStage(due, day(18))).toBe(0);
    expect(papersStage(due, day(20))).toBe(1);
    expect(papersStage(due, day(27))).toBe(2);
    expect(papersStage(due, day(30))).toBe(3);
    expect(papersStage(due, day(59))).toBe(3);
    expect(papersStage(due, day(60))).toBe(4);
    expect(starterDay(at, day(0))).toBe(1);
    expect(starterDay(at, day(29.5))).toBe(30);
  });
});

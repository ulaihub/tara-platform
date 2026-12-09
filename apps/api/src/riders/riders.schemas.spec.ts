import {
  advisedDocuments,
  BRANDS_BY_VEHICLE,
  brandFits,
  requiredDocuments,
  vehicleComplete,
} from './riders.schemas.js';

describe('véhicules des livreurs (R12)', () => {
  it('demande permis A à moto, permis B et visite technique en voiture et utilitaire', () => {
    const flat = (type: Parameters<typeof requiredDocuments>[0]) => requiredDocuments(type).flat();
    for (const type of ['MOTORBIKE', 'TRICYCLE'] as const) {
      expect(flat(type)).toContain('DRIVING_LICENSE');
      expect(flat(type)).not.toContain('DRIVING_LICENSE_B');
      expect(flat(type)).not.toContain('TECHNICAL_INSPECTION');
    }
    for (const type of ['CAR', 'VAN'] as const) {
      expect(flat(type)).toContain('DRIVING_LICENSE_B');
      expect(flat(type)).toContain('TECHNICAL_INSPECTION');
      expect(flat(type)).not.toContain('DRIVING_LICENSE');
      // Pièces communes à tous.
      for (const doc of ['NATIONAL_ID_FRONT', 'INSURANCE', 'SELFIE', 'CRIMINAL_RECORD']) {
        expect(flat(type)).toContain(doc);
      }
    }
    // Assurance des marchandises : conseillée pour l'utilitaire, jamais exigée.
    expect(advisedDocuments('VAN')).toEqual([['GOODS_INSURANCE']]);
    expect(advisedDocuments('CAR')).toEqual([]);
    expect(flat('VAN')).not.toContain('GOODS_INSURANCE');
  });

  it('propose des marques selon le véhicule, « Autre » partout', () => {
    expect(brandFits('MOTORBIKE', 'HAOJUE')).toBe(true);
    expect(brandFits('CAR', 'HAOJUE')).toBe(false);
    expect(brandFits('CAR', 'TOYOTA')).toBe(true);
    expect(brandFits('VAN', 'FOTON')).toBe(true);
    expect(brandFits('CAR', 'FOTON')).toBe(false);
    for (const brands of Object.values(BRANDS_BY_VEHICLE)) expect(brands.at(-1)).toBe('OTHER');
  });

  it('juge le véhicule incomplet si la marque ne va pas avec le type', () => {
    const car = { vehicleBrand: 'TOYOTA', vehicleBrandOther: null, vehicleColor: 'WHITE' };
    expect(vehicleComplete({ ...car, vehicleType: 'VAN' })).toBe(true);
    expect(vehicleComplete({ ...car, vehicleType: 'MOTORBIKE' })).toBe(false);
    expect(vehicleComplete({ ...car, vehicleBrand: 'HAOJUE', vehicleType: 'CAR' })).toBe(false);
  });
});

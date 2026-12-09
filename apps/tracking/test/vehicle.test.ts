import { describe, expect, it } from 'vitest';
import { vehicleLine } from '../src/format.js';

/** Véhicule du livreur sur la page de suivi (R12), comme dans l'app expéditeur. */
describe('véhicule du livreur', () => {
  const rider = {
    vehicleType: 'VAN' as const,
    vehicleBrand: 'TOYOTA',
    vehicleBrandOther: null,
    vehicleColor: 'WHITE',
    plateNumber: 'LT 456 CC',
  };

  it('écrit type, couleur accordée et marque', () => {
    expect(vehicleLine(rider, 'Camionnette', 'fr')).toBe('Camionnette blanche Toyota · LT 456 CC');
    expect(vehicleLine(rider, 'Van', 'en')).toBe('White Toyota van · LT 456 CC');
    // Tricycle : masculin.
    expect(
      vehicleLine({ ...rider, vehicleType: 'TRICYCLE', vehicleBrand: 'KIA' }, 'Tricycle', 'fr'),
    ).toBe('Tricycle blanc Kia · LT 456 CC');
  });

  it('marque tapée par le livreur, et rien d’inventé quand il manque une information', () => {
    expect(
      vehicleLine(
        { ...rider, vehicleType: 'CAR', vehicleBrand: 'OTHER', vehicleBrandOther: 'Lada' },
        'Voiture',
        'fr',
      ),
    ).toBe('Voiture blanche Lada · LT 456 CC');
    expect(
      vehicleLine(
        { ...rider, vehicleBrand: null, vehicleColor: null, plateNumber: null },
        'Camionnette',
        'fr',
      ),
    ).toBe('Camionnette');
  });
});

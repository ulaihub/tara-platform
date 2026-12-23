import { describe, expect, it } from 'vitest';
import {
  agencyChoices,
  levelReady,
  papersDaysLeft,
  requirementLines,
  shareBpsFrom,
} from '../src/lib/agencies';
import type { Agency, AgencyDetail } from '../src/lib/schemas';

const agency = (id: string, name: string, status: Agency['status'] = 'VERIFIED'): Agency => ({
  id,
  name,
  code: 'KMR-4825',
  taraShareBps: 2000,
  status,
  managerName: 'Jean Mbarga',
  managerPhone: '+237677000021',
  customerPhone: null,
  rccm: null,
  niu: null,
  address: null,
  riders: 0,
  merchants: 0,
  selfRegistered: false,
  starterAt: null,
  papersDueAt: null,
  restricted: false,
  pendingDocuments: 0,
  createdAt: '2026-12-09T08:00:00.000Z',
});

describe('Agences partenaires (H11-1)', () => {
  it('lit la part de Tara tapée en pourcentage', () => {
    expect(shareBpsFrom('20')).toBe(2000);
    expect(shareBpsFrom(' 12,5 % ')).toBe(1250);
    expect(shareBpsFrom('0')).toBe(0);
    expect(shareBpsFrom('100')).toBe(10_000);
    expect(shareBpsFrom('101')).toBeNull();
    expect(shareBpsFrom('-5')).toBeNull();
    expect(shareBpsFrom('vingt')).toBeNull();
    expect(shareBpsFrom('')).toBeNull();
  });

  it('propose les agences validées par nom, et garde l’agence actuelle même suspendue', () => {
    const list = [
      agency('b', 'Zeta'),
      agency('a', 'Alpha', 'STARTER'),
      agency('c', 'Coupée', 'SUSPENDED'),
      agency('d', 'Attente', 'PENDING'),
    ];
    expect(agencyChoices(list, null).map((a) => a.name)).toEqual(['Alpha', 'Zeta']);
    expect(agencyChoices(list, 'c').map((a) => a.name)).toEqual(['Alpha', 'Coupée', 'Zeta']);
  });

  it('range les pièces sous chaque exigence et dit si un niveau est prêt (H11-1b)', () => {
    const doc = (
      id: string,
      type: AgencyDetail['documents'][number]['type'],
      createdAt: string,
    ) => ({
      id,
      type,
      label: type,
      status: 'PENDING' as const,
      expiresOn: null,
      uploadedBy: null,
      reviewedBy: null,
      reviewedAt: null,
      rejectionReason: null,
      createdAt,
    });
    const detail = {
      ...agency('a', 'Alpha', 'PENDING'),
      documents: [
        doc('1', 'MANAGER_ID', '2026-12-01T08:00:00Z'),
        doc('2', 'MANAGER_ID', '2026-12-02T08:00:00Z'),
        doc('3', 'BANK_DETAILS', '2026-12-02T08:00:00Z'),
      ],
      requirements: [
        { types: ['MANAGER_ID'], label: 'CNI du gérant', level: 1, met: true },
        { types: ['RIDER_LIST'], label: 'Liste des livreurs', level: 1, met: true },
        {
          types: ['BANK_DETAILS', 'MERCHANT_MOBILE_MONEY'],
          label: 'RIB ou Mobile Money',
          level: 2,
          met: false,
        },
      ],
      extendedAt: null,
      extensionReason: null,
      verifiedAt: null,
      levelChangedAt: null,
      levelChangedBy: null,
    } as AgencyDetail;
    const first = requirementLines(detail, 1);
    expect(first.map((line) => line.documents.map((d) => d.id))).toEqual([['2', '1'], []]);
    expect(requirementLines(detail, 2)[0]?.documents.map((d) => d.id)).toEqual(['3']);
    expect(levelReady(detail, 1)).toBe(true);
    expect(levelReady(detail, 2)).toBe(false);
    const now = new Date('2026-12-09T08:00:00Z');
    expect(papersDaysLeft('2026-12-19T08:00:00Z', now)).toBe(10);
    expect(papersDaysLeft('2026-12-08T08:00:00Z', now)).toBe(-1);
  });
});

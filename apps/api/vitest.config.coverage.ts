import { defineConfig } from 'vitest/config';
import db from './vitest.config.db.js';
import unit from './vitest.config.js';

/**
 * Couverture des règles importantes (L9, recette N19) : tests unitaires et tests en base
 * lancés ensemble, mesurés sur la tarification, l'attribution et l'argent. La commande échoue
 * sous 80 % de lignes, d'instructions ou de fonctions dans un de ces modules, ou sous 75 % de
 * cas « si… sinon » (mesure qui varie d'environ 2 points d'un lancement à l'autre, selon
 * l'ordre des tâches de fond : un seuil à 80 % échouerait au hasard).
 * Prérequis : ceux de `test:db` (base migrée, Redis).
 * Le simulateur de 50 livreurs (critère de vitesse) n'y est pas : il reste dans `test:db`.
 */
const MODULES = ['pricing', 'dispatch', 'finance'];
const RULE = { lines: 80, statements: 80, functions: 80, branches: 75 };

export default defineConfig({
  test: {
    projects: [
      { ...unit, test: { ...unit.test, name: 'unitaires' } },
      {
        ...db,
        test: {
          ...db.test,
          name: 'base',
          // Critère de vitesse (phase 2), faussé par la mesure qui ralentit tout : il reste
          // lancé par `test:db`.
          exclude: ['test/simulator.db-spec.ts'],
        },
      },
    ],
    fileParallelism: false,
    coverage: {
      provider: 'v8',
      include: MODULES.map((module) => `src/${module}/**/*.ts`),
      exclude: ['**/*.spec.ts', '**/*.module.ts'],
      reporter: ['text', 'text-summary'],
      thresholds: Object.fromEntries(MODULES.map((module) => [`src/${module}/**`, RULE])),
    },
  },
});

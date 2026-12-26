import { describe, expect, it } from 'vitest';
import { RevisionDeLaPlanilla, type DependenciasDeLaRevision } from './revision-de-la-planilla.js';

const revision = (seDice: boolean) =>
  new RevisionDeLaPlanilla({
    cultivos: {
      activo: async () => true,
      enlaces: async () => ({ seDice, enlazados: [{ tipoDeLaborId: 't-1', laborId: 'l-1' }] }),
    },
    lecturas: { laboresSinDestino: async () => [{ id: 'l-1', nombre: 'Chapeo' }] },
  } as unknown as DependenciasDeLaRevision);

const planilla = { grupoDePagoId: 'g-1', desde: '2026-05-11', hasta: '2026-05-17' };
const operador = {} as Parameters<RevisionDeLaPlanilla['laboresSinDestino']>[0];
const sinDestino = (seDice: boolean) =>
  revision(seDice).laboresSinDestino(operador, planilla as Parameters<RevisionDeLaPlanilla['laboresSinDestino']>[1]);

describe('las labores sin destino de una planilla', () => {
  it('avisa también las enlazadas con Cultivos, si los jornales salen de Planilla', async () => {
    expect(await sinDestino(true)).toEqual(['Chapeo']);
    expect(await sinDestino(false)).toEqual([]);
  });
});

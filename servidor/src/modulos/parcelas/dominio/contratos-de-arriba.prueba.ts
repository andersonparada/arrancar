import { describe, expect, it } from 'vitest';
import { contratosDeArriba } from './contratos-de-arriba.js';
import type { ContratoDeLaRama } from './contratos-de-la-rama.js';

const madres = new Map<string, string | null>([
  ['terreno', null],
  ['lote', 'terreno'],
  ['pante', 'lote'],
]);

const contrato = (numero: number, parcelaId: string, cambios: Partial<ContratoDeLaRama> = {}): ContratoDeLaRama => ({
  contratoId: `c${numero}`,
  numero,
  enEspecie: true,
  desde: '2026-01-01',
  hasta: null,
  parcelas: [{ parcelaId, completa: true }],
  ...cambios,
});

const de = (contratos: ContratoDeLaRama[], parcelaId = 'pante') =>
  contratosDeArriba({ parcelaId, hoy: '2026-06-01' }, madres, contratos);

describe('los contratos de arriba de una división', () => {
  it('cubre el del terreno incluido completo, a cualquier profundidad', () => {
    expect(de([contrato(12, 'terreno')])).toEqual([
      { contratoId: 'c12', terrenoId: 'terreno', situacion: 'rige', otro: null },
    ]);
  });

  it('el parcial no baja y el que nombra a la división no es de arriba', () => {
    const parcial = contrato(1, 'terreno', { parcelas: [{ parcelaId: 'terreno', completa: false }] });

    expect(de([parcial, contrato(2, 'pante')])).toEqual([]);
    expect(de([contrato(3, 'terreno')], 'terreno')).toEqual([]);
  });

  it('dice cuál manda cuando hay uno más cercano', () => {
    const [delTerreno] = de([contrato(12, 'terreno'), contrato(20, 'lote')]);

    expect(delTerreno).toMatchObject({ contratoId: 'c12', otro: { numero: 20 } });
  });

  it('distingue el que no ha empezado del vencido', () => {
    const situaciones = de([
      contrato(1, 'terreno', { desde: '2026-09-01' }),
      contrato(2, 'terreno', { hasta: '2026-02-01' }),
    ]).map(({ situacion }) => situacion);

    expect(situaciones).toEqual(['por_empezar', 'vencido']);
  });
});

import { describe, expect, it } from 'vitest';
import { contratoMasCercano, tramosDeLaParcela, type ContratoDeLaRama } from './contratos-de-la-rama.js';

const madres = new Map([
  ['terreno', null],
  ['seccion', 'terreno'],
  ['lote', 'seccion'],
]);

const contrato = (
  contratoId: string,
  parcelaId: string,
  cambios: Partial<ContratoDeLaRama> & { completa?: boolean } = {},
): ContratoDeLaRama => {
  const { completa = true, ...resto } = cambios;
  return {
    contratoId,
    numero: Number(contratoId.replace(/\D/g, '')),
    enEspecie: true,
    desde: '2026-01-01',
    hasta: '2026-12-31',
    parcelas: [{ parcelaId, completa }],
    ...resto,
  };
};

const delTerreno = contrato('c12', 'terreno');
const delLote = (cambios: Partial<ContratoDeLaRama> = {}) =>
  contrato('c15', 'lote', { desde: '2026-03-01', hasta: '2026-06-30', ...cambios });
const tramos = (contratos: ContratoDeLaRama[], parcelaId = 'lote') => tramosDeLaParcela(parcelaId, madres, contratos);

describe('qué contrato manda en una parcela cada día', () => {
  it('el del terreno completo cubre los lotes de todos los niveles', () => {
    expect(tramos([delTerreno])).toEqual([{ contratoId: 'c12', desde: '2026-01-01', hasta: null }]);
  });

  it('el propio del lote lo reemplaza mientras rige y después vuelve el del terreno', () => {
    expect(tramos([delTerreno, delLote()])).toEqual([
      { contratoId: 'c12', desde: '2026-01-01', hasta: '2026-02-28' },
      { contratoId: 'c15', desde: '2026-03-01', hasta: '2026-06-30' },
      { contratoId: 'c12', desde: '2026-07-01', hasta: null },
    ]);
  });

  it('un contrato parcial del terreno no baja a los lotes', () => {
    expect(tramos([contrato('c12', 'terreno', { completa: false })])).toEqual([]);
    expect(tramos([contrato('c12', 'terreno', { completa: false })], 'terreno')).toHaveLength(1);
  });

  it('a la misma distancia cuentan los dos y el de una sección manda sobre el del terreno', () => {
    const otro = contrato('c13', 'seccion');
    const tambien = contrato('c14', 'seccion');

    expect(tramos([delTerreno, otro, tambien]).map((t) => t.contratoId)).toEqual(['c13', 'c14']);
  });

  it('sin ninguno vigente sigue el último que venció, y en empate el más cercano', () => {
    const corto = contrato('c12', 'terreno', { hasta: '2026-02-28' });
    const propio = delLote({ desde: '2026-01-01', hasta: '2026-02-28' });

    expect(tramos([corto, propio])).toEqual([{ contratoId: 'c15', desde: '2026-01-01', hasta: null }]);
    expect(tramos([corto, delLote({ desde: '2026-01-01', hasta: '2026-02-20' })])).toContainEqual({
      contratoId: 'c12',
      desde: '2026-02-21',
      hasta: null,
    });
  });

  it('un contrato propio en dinero tapa al del terreno en especie', () => {
    const enDinero = delLote({ enEspecie: false });

    expect(tramos([delTerreno, enDinero]).map((t) => [t.contratoId, t.desde, t.hasta])).toEqual([
      ['c12', '2026-01-01', '2026-02-28'],
      ['c15', '2026-03-01', '2026-06-30'],
      ['c12', '2026-07-01', null],
    ]);
  });

  it('sin divisiones, uno en dinero no le quita a la especie vencida lo que cae después', () => {
    const especie = contrato('c1', 'terreno', { hasta: '2026-03-31' });
    const dinero = contrato('c2', 'terreno', { desde: '2026-04-01', enEspecie: false });

    const especieManda = tramos([especie, dinero], 'terreno').filter((t) => t.contratoId === 'c1');

    expect(especieManda).toEqual([{ contratoId: 'c1', desde: '2026-01-01', hasta: null }]);
  });

  it('dice qué contrato más cercano rige hoy en un lote', () => {
    const entrada = { parcelaId: 'lote', fecha: '2026-04-01', aDistancia: 2 };

    expect(contratoMasCercano(entrada, madres, [delLote()])?.numero).toBe(15);
    expect(contratoMasCercano({ ...entrada, fecha: '2026-08-01' }, madres, [delLote()])).toBeNull();
    expect(contratoMasCercano({ ...entrada, aDistancia: 0 }, madres, [delLote()])).toBeNull();
  });
});

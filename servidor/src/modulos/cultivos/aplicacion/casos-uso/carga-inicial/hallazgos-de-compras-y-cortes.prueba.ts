import { describe, expect, it } from 'vitest';
import type { RenglonDeRevisionDeSaldos } from '../../puertos/carga-inicial.js';
import { hallazgoDeCostosAnteriores, hallazgosDeComprasYCortes } from './hallazgos-de-compras-y-cortes.js';

const renglon = (cambios: Partial<RenglonDeRevisionDeSaldos>): RenglonDeRevisionDeSaldos => ({
  ...{ hallazgo: 'compras_en_ciclo', registroId: 'r', nombre: 'MAIZ (Milpa)', cantidad: 2, corte: null, total: 1 },
  ...cambios,
});

describe('hallazgos de compras y cortes', () => {
  it('nombra lo que ve, cuenta lo demás y no repite el nombre en el mensaje', () => {
    const hallazgos = hallazgosDeComprasYCortes(
      [
        renglon({ total: 1 }),
        renglon({ hallazgo: 'compras_en_bolsa', nombre: null, total: 1 }),
        renglon({ hallazgo: 'corte_distinto', cantidad: null, corte: '2026-12-30', total: 3 }),
      ],
      '2027-01-01',
    );

    expect(hallazgos.map(({ codigo }) => codigo)).toEqual([
      'compras_anteriores_en_ciclo_con_saldo',
      'compras_anteriores_en_bolsa_comun_sin_nombrar',
      'corte_distinto_del_dia_anterior',
      'corte_distinto_del_dia_anterior_sin_nombrar',
    ]);
    expect(hallazgos[0]!.mensaje).toBe(
      'Tiene 2 compras de antes del 01/01/2027 cargadas aparte de su saldo inicial. Revise que no estén contadas también en ese saldo.',
    );
    expect(hallazgos[1]!.mensaje).toBe(
      'Hay 1 localidad más con compras de antes del inicio que no se nombran aquí (no la ve o pasan de 100).',
    );
    expect(hallazgos[2]!.mensaje).toContain('Si el 31/12/2026 el ciclo tuvo');
    expect(hallazgos[3]!.mensaje).toContain('2 ciclos más con otro corte');
  });

  it('solo los costos anteriores piden motivo', () => {
    expect(hallazgoDeCostosAnteriores([], '2027-01-01')).toEqual([]);
    expect(
      hallazgoDeCostosAnteriores([{ tipo: 'labor', cantidad: 1, primera: '2026-12-28' }], '2027-01-01'),
    ).toMatchObject([{ codigo: 'costos_anteriores_al_inicio', nivel: 'pide_motivo', registro: null }]);
  });
});

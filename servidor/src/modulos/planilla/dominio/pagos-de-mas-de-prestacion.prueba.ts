import { describe, expect, it } from 'vitest';
import { pagosPorRevisar, type LineaDePrestacion } from './pagos-de-mas-de-prestacion.js';

const linea = (cambios: Partial<LineaDePrestacion> = {}): LineaDePrestacion => ({
  trabajadorId: 't',
  relacionId: 'r',
  prestacion: 'bono_14',
  periodo: '2026-07-01',
  monto: 100,
  aCuenta: 0,
  porCondicion: false,
  ...cambios,
});

describe('pagosPorRevisar', () => {
  it('suma las líneas del mismo período y separa relaciones y períodos', () => {
    const pagos = pagosPorRevisar([
      linea(),
      linea({ monto: 50, aCuenta: 50 }),
      linea({ periodo: '2025-07-01' }),
      linea({ relacionId: 'otra' }),
    ]);

    expect(pagos.map(({ monto, aCuenta }) => [monto, aCuenta])).toEqual([
      [150, 50],
      [100, 0],
      [100, 0],
    ]);
  });

  it('lo que solo paga el concepto fijo de la condición no se revisa; junto a un pago a mano, sí suma', () => {
    expect(pagosPorRevisar([linea({ porCondicion: true })])).toEqual([]);
    expect(pagosPorRevisar([linea({ porCondicion: true }), linea()])[0]?.monto).toBe(200);
  });
});

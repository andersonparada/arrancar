import { describe, expect, it } from 'vitest';
import type { PagoDePlanilla } from '../../../dominio/pagos/datos-de-pago.js';
import { PagoFueraDeAlcance } from '../../../dominio/pagos/errores-de-pago.js';
import { exigirAlcanceCompletoDelPago, pagosVistosCompletos, retirosVistosCompletos } from './alcance-del-pago.js';

const pago = (id: string, recibosVistos: number) =>
  ({ id, recibos: new Array(recibosVistos).fill({}) }) as PagoDePlanilla;
const consultas = (totales: Record<string, number>) => ({
  recibosDeLosPagos: async () => new Map(Object.entries(totales)),
});

describe('alcance completo de un pago', () => {
  it('un pago es completo si el usuario ve tantos recibos como tiene en la base', async () => {
    const completos = await pagosVistosCompletos(consultas({ a: 2, b: 3 }), [pago('a', 2), pago('b', 1)]);

    expect([...completos]).toEqual(['a']);
  });

  it('exigirlo rechaza el pago con recibos que el usuario no ve', async () => {
    await expect(exigirAlcanceCompletoDelPago(consultas({ a: 2 }), pago('a', 1))).rejects.toBeInstanceOf(
      PagoFueraDeAlcance,
    );
    await expect(exigirAlcanceCompletoDelPago(consultas({ a: 2 }), pago('a', 2))).resolves.toBeUndefined();
  });
});

describe('alcance completo de un retiro', () => {
  it('es completo solo si todos sus pagos se ven completos; sin pagos también lo es', async () => {
    const pagosDe: Record<string, PagoDePlanilla[]> = {
      completo: [pago('a', 2)],
      mezclado: [pago('b', 2), pago('c', 1)],
      vacio: [],
    };
    const lectura = {
      listar: async ({ retiroId }: { retiroId?: string }) => pagosDe[retiroId ?? ''] ?? [],
      recibosDeLosPagos: async () =>
        new Map([
          ['a', 2],
          ['b', 2],
          ['c', 3],
        ]),
    };

    const completos = await retirosVistosCompletos(lectura, ['completo', 'mezclado', 'vacio']);

    expect([...completos].sort()).toEqual(['completo', 'vacio']);
  });
});

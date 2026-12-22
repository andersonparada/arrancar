import { describe, expect, it } from 'vitest';
import { arrastresDelRecorrido } from './arrastres.js';
import type { MovimientoDelKardex } from './movimientos-del-kardex.js';
import type { ResultadoDeMovimiento } from './tipos.js';

const movimiento = (id: string, dia: number, datos: [bigint, 'mercaderia' | 'suministros', bigint]) => {
  const [cantidad, tipoDeInventario, saldoValor] = datos;
  const fecha = `2026-03-0${dia}`;
  return { id, fecha, secuencia: dia, cantidad, tipoDeInventario, saldoValor } as unknown as MovimientoDelKardex;
};

const resultado = (id: string, saldoValor: bigint) => ({ id, saldoValor }) as unknown as ResultadoDeMovimiento;

const entrada = movimiento('e', 1, [10n, 'mercaderia', 10_000n]);
const salida = movimiento('s', 2, [-10n, 'mercaderia', 0n]);
const nueva = movimiento('n', 3, [5n, 'suministros', 6_000n]);

describe('arrastres entre tipos de inventario', () => {
  it('anular la salida de antes del cambio lleva su costo al tipo nuevo', () => {
    const arrastres = arrastresDelRecorrido({
      guardados: [entrada, nueva],
      resultados: [resultado('e', 10_000n), resultado('n', 16_000n)],
      nuevos: new Set(),
      quitados: [salida],
    });

    expect(arrastres).toEqual([
      { deTipo: 'mercaderia', aTipo: 'suministros', fecha: '2026-03-03', diferenciaCentavos: 10_000 },
    ]);
  });

  it('el primer movimiento del tipo nuevo arrastra lo que quedaba; sin existencia no hay arrastre', () => {
    const conExistencia = arrastresDelRecorrido({
      guardados: [entrada, nueva],
      resultados: [resultado('e', 10_000n), resultado('n', 16_000n)],
      nuevos: new Set(['n']),
      quitados: [],
    });
    const enCero = arrastresDelRecorrido({
      guardados: [entrada, salida, nueva],
      resultados: [resultado('e', 10_000n), resultado('s', 0n), resultado('n', 6_000n)],
      nuevos: new Set(['n']),
      quitados: [],
    });

    expect(conExistencia).toMatchObject([{ diferenciaCentavos: 10_000 }]);
    expect(enCero).toEqual([]);
  });

  it('una frontera que desaparece devuelve lo que había cruzado', () => {
    const guardada = movimiento('n', 3, [5n, 'suministros', 16_000n]);
    const arrastres = arrastresDelRecorrido({
      guardados: [entrada],
      resultados: [resultado('e', 10_000n)],
      nuevos: new Set(),
      quitados: [guardada],
    });

    expect(arrastres).toMatchObject([{ diferenciaCentavos: -10_000 }]);
  });
});

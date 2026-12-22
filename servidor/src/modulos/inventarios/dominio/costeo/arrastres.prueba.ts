import { describe, expect, it } from 'vitest';
import { arrastresDelRecorrido } from './arrastres.js';
import type { MovimientoDelKardex } from './movimientos-del-kardex.js';
import type { ResultadoDeMovimiento } from './tipos.js';

type Tipo = 'mercaderia' | 'suministros';
type Datos = [cantidad: bigint, tipo: Tipo, saldoValor: bigint];

/** La secuencia es el orden de registro y el día, el de la fecha. */
function movimiento(id: string, [dia, secuencia]: [number, number], [cantidad, tipoDeInventario, saldoValor]: Datos) {
  const tipo = cantidad > 0n ? 'entrada' : cantidad < 0n ? 'salida' : 'valor';
  const posicion = { id, fecha: `2026-03-0${dia}`, secuencia, tipo, cantidad, costoTotal: 0n };
  return { ...posicion, tipoDeInventario, saldoValor } as unknown as MovimientoDelKardex;
}

const resultado = (id: string, saldoValor: bigint) => ({ id, saldoValor }) as unknown as ResultadoDeMovimiento;
const resultadosDe = (movimientos: readonly MovimientoDelKardex[], saldos: readonly bigint[]) =>
  movimientos.map((m, i) => resultado(m.id, saldos[i]!));

const entrada = movimiento('e', [1, 1], [10n, 'mercaderia', 10_000n]);
const salida = movimiento('s', [2, 2], [-10n, 'mercaderia', 0n]);
const nueva = movimiento('n', [3, 3], [5n, 'suministros', 6_000n]);

/** Lo que cruza cuando todo se registra de una vez sobre lo que ya había. */
const alRegistrar = (guardados: MovimientoDelKardex[], saldos: bigint[], nuevos: string[]) =>
  arrastresDelRecorrido({
    guardados,
    resultados: resultadosDe(guardados, saldos),
    nuevos: new Set(nuevos),
    quitados: [],
  });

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
    const conExistencia = alRegistrar([entrada, nueva], [10_000n, 16_000n], ['n']);
    const enCero = alRegistrar([entrada, salida, nueva], [10_000n, 0n, 6_000n], ['n']);

    expect(conExistencia).toMatchObject([{ diferenciaCentavos: 10_000 }]);
    expect(enCero).toEqual([]);
  });

  it('una frontera que desaparece devuelve lo que había cruzado', () => {
    const guardada = movimiento('n', [3, 3], [5n, 'suministros', 16_000n]);
    const arrastres = arrastresDelRecorrido({
      guardados: [entrada],
      resultados: [resultado('e', 10_000n)],
      nuevos: new Set(),
      quitados: [guardada],
    });

    expect(arrastres).toMatchObject([{ diferenciaCentavos: -10_000 }]);
  });

  it('en el mismo día la entrada va antes que la salida, aunque se registrara después', () => {
    const ayer = movimiento('e', [1, 1], [10n, 'mercaderia', 10_000n]);
    const venta = movimiento('s', [2, 2], [-10n, 'mercaderia', 0n]);
    const compra = movimiento('n', [2, 3], [5n, 'suministros', 16_000n]);
    // El kardex: entrada de A, entrada de B (saldo 160) y la salida de A (saldo 53.33).
    const arrastres = alRegistrar([ayer, venta, compra], [10_000n, 5_333n, 16_000n], ['n']);

    expect(arrastres).toEqual([
      { deTipo: 'mercaderia', aTipo: 'suministros', fecha: '2026-03-02', diferenciaCentavos: 10_000 },
      { deTipo: 'suministros', aTipo: 'mercaderia', fecha: '2026-03-02', diferenciaCentavos: 16_000 },
    ]);
  });

  it('un valor registrado después de la salida del mismo día va antes que ella: en cero no cruza nada', () => {
    const venta = movimiento('s', [5, 2], [-10n, 'mercaderia', 0n]);
    const flete = movimiento('f', [5, 3], [0n, 'mercaderia', 11_000n]);
    const despues = movimiento('n', [8, 4], [5n, 'suministros', 6_000n]);

    expect(alRegistrar([entrada, venta, flete, despues], [10_000n, 0n, 11_000n, 6_000n], ['n'])).toEqual([]);
  });

  it('un movimiento de valor del tipo nuevo también marca la frontera', () => {
    const flete = movimiento('f', [4, 4], [0n, 'suministros', 10_500n]);

    expect(alRegistrar([entrada, flete], [10_000n, 10_500n], ['f'])).toMatchObject([
      { deTipo: 'mercaderia', aTipo: 'suministros', diferenciaCentavos: 10_000 },
    ]);
  });
});

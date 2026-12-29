import { describe, expect, it } from 'vitest';
import type { MovimientoDeCantidad } from './costeo/cantidades-por-clave.js';
import { exigirMismasFechas } from './lote.js';
import { disponibleDesde, repartirEntreLotes, sinVencer, type LoteDisponible } from './propuesta-de-lotes.js';

let secuencia = 0;
const movimiento = (fecha: string, tipo: 'entrada' | 'salida', cantidad: bigint): MovimientoDeCantidad => ({
  id: `m${++secuencia}`,
  secuencia,
  fecha,
  tipo,
  cantidad,
  clave: 'a',
});

describe('lo que puede sacar una salida nueva', () => {
  it('no cuenta con lo que entra después', () => {
    const movimientos = [movimiento('2026-03-01', 'entrada', 5n), movimiento('2026-03-09', 'entrada', 10n)];

    expect(disponibleDesde(movimientos, '2026-03-05').get('a')).toBe(5n);
  });

  it('descuenta lo que una salida posterior ya usa', () => {
    const movimientos = [movimiento('2026-03-01', 'entrada', 5n), movimiento('2026-03-09', 'salida', 4n)];

    expect(disponibleDesde(movimientos, '2026-03-05').get('a')).toBe(1n);
  });

  it('antes de la primera entrada no hay nada', () => {
    expect(disponibleDesde([movimiento('2026-03-09', 'entrada', 5n)], '2026-03-05').get('a')).toBe(0n);
  });
});

const lote = (loteId: string, fechaDeVencimiento: string | null, disponible: bigint): LoteDisponible => ({
  loteId,
  fechaDeVencimiento,
  disponible,
});

describe('reparto entre lotes', () => {
  it('no propone vencidos; el que vence ese día todavía sirve', () => {
    const lotes = [lote('viejo', '2026-03-04', 5n), lote('hoy', '2026-03-05', 5n), lote('sin', null, 5n)];

    expect(sinVencer(lotes, '2026-03-05').map((l) => l.loteId)).toEqual(['hoy', 'sin']);
  });

  it('un renglón siguiente no vuelve a contar con lo ya tomado y dice lo que falta', () => {
    const lotes = [lote('a', '2026-04-01', 5n), lote('b', '2026-05-01', 3n)];

    expect(repartirEntreLotes(6n, lotes)).toEqual({
      tomas: [
        { loteId: 'a', cantidad: 5n },
        { loteId: 'b', cantidad: 1n },
      ],
      faltante: 0n,
    });
    expect(repartirEntreLotes(4n, lotes)).toEqual({ tomas: [{ loteId: 'b', cantidad: 2n }], faltante: 2n });
  });
});

describe('fechas de un lote que ya existe', () => {
  const existente = {
    codigo: 'M-1',
    fechaDeVencimiento: '2027-06-26',
    fechaDeFabricacion: null,
    observaciones: null,
  };

  it('acepta la misma o ninguna', () => {
    expect(() => exigirMismasFechas(existente, {})).not.toThrow();
    expect(() => exigirMismasFechas(existente, { fechaDeVencimiento: '2027-06-26' })).not.toThrow();
  });

  it('rechaza otra', () => {
    expect(() => exigirMismasFechas(existente, { fechaDeVencimiento: '2027-06-27' })).toThrow('vencimiento');
    expect(() => exigirMismasFechas(existente, { fechaDeFabricacion: '2026-12-28' })).toThrow('fabricación');
  });
});

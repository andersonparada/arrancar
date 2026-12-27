import { describe, expect, it } from 'vitest';
import { exigirQueSePuedaQuitar, exigirSaldoPara, saldoAl, type MovimientoParaSaldo } from './saldo-diario.js';

/** `categoria` solo importa en el caso que separa categorías. */
const m = (tipo: MovimientoParaSaldo['tipo'], fecha: string, cabezas: number): MovimientoParaSaldo => ({
  tipo,
  fecha,
  cabezas,
  categoria: 'oveja',
});

describe('saldo diario de un lote', () => {
  const libro = [m('compra', '2026-02-01', 100), m('compra', '2026-02-10', 50)];

  it('rechaza la salida atrasada que dejaría negativo un día pasado, aunque hoy alcance', () => {
    expect(() => exigirSaldoPara(libro, m('baja', '2026-02-05', 120))).toThrow('Quedan 100');
    expect(() => exigirSaldoPara(libro, m('baja', '2026-02-10', 120))).not.toThrow();
  });

  it('también mira los días posteriores a la salida y separa por categoría', () => {
    const conVenta = [...libro, m('baja', '2026-03-01', 140)];

    expect(() => exigirSaldoPara(conVenta, m('muerte', '2026-02-05', 11))).toThrow('Quedan 10');
    expect(() => exigirSaldoPara(conVenta, { ...m('muerte', '2026-02-05', 1), categoria: 'carnero' })).toThrow(
      'Quedan 0',
    );
    expect(saldoAl(conVenta, '2026-02-09')).toBe(100);
    expect(saldoAl(conVenta)).toBe(10);
  });

  it('en el mismo día las entradas van primero', () => {
    const libroDelDia = [m('baja', '2026-02-01', 5), m('compra', '2026-02-01', 5)];

    expect(() => exigirQueSePuedaQuitar(libroDelDia, [])).not.toThrow();
  });

  it('no deja quitar una entrada de la que ya salieron cabezas y dice qué anular antes', () => {
    const quedan = [m('baja', '2026-03-01', 40)];

    expect(() => exigirQueSePuedaQuitar(quedan, [m('compra', '2026-02-01', 100)])).toThrow(
      'Anule primero la venta o baja del 2026-03-01',
    );
  });
});

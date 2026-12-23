import { describe, expect, it } from 'vitest';
import { recalcularPorTramos } from './tramos-de-metodo.js';
import type { MetodoDeCosteo, MovimientoDeCosto, ResultadoDeMovimiento } from './tipos.js';

let secuencia = 0;
const mov = (id: string, tipo: MovimientoDeCosto['tipo'], datos: Partial<MovimientoDeCosto>): MovimientoDeCosto => ({
  id,
  tipo,
  fecha: '2026-01-10',
  secuencia: (secuencia += 1),
  cantidad: 0n,
  valor: 0n,
  ...datos,
});
const entrada = (id: string, cantidad: bigint, valor: bigint) =>
  mov(id, 'entrada', { cantidad, valor, fecha: '2026-01-01' });
const salida = (id: string, cantidad: bigint, fecha = '2026-01-10') => mov(id, 'salida', { cantidad, fecha });
const flete = (entradaId: string, parte: bigint, fecha = '2026-01-20') =>
  mov('flete', 'valor', { fecha, reparto: { entradaId, parte } });

const del = (resultados: readonly ResultadoDeMovimiento[]) => resultados.find((r) => r.id === 'flete')!;
const montos = (r: ResultadoDeMovimiento) => (r.porSalida ?? []).map((p) => [p.salidaId, p.monto]);
const correr = (metodo: MetodoDeCosteo, movimientos: MovimientoDeCosto[]) =>
  del(recalcularPorTramos(movimientos, [{ desde: '0000-01-01', metodo }]).resultados);
const sinSalida = (r: ResultadoDeMovimiento) =>
  r.aResultados - (r.porSalida ?? []).reduce((suma, p) => suma + p.monto, 0n);

describe('reparto por salida', () => {
  it.each(['promedio_ponderado', 'peps'] as const)('reparte el flete entre las salidas anteriores (%s)', (metodo) => {
    const r = correr(metodo, [entrada('e', 10n, 1000n), salida('s1', 3n), salida('s2', 4n), flete('e', 10_000n)]);

    expect(montos(r)).toEqual([
      ['s1', 3000n],
      ['s2', 4000n],
    ]);
    expect([r.costo, sinSalida(r)]).toEqual([3000n, 0n]);
  });

  it('una rebaja mayor que lo que queda deja el exceso sin salida', () => {
    const r = correr('promedio_ponderado', [entrada('e', 2n, 10n), salida('s1', 1n), flete('e', -100n)]);

    expect(montos(r)).toEqual([['s1', -50n]]);
    expect([r.costo, sinSalida(r)]).toEqual([-5n, -45n]);
  });

  it('al azar, lo absorbido más lo de cada salida y lo que no tiene salida es la parte', () => {
    for (let vuelta = 1n; vuelta <= 40n; vuelta += 1n) {
      const movimientos = [entrada('e', 97n, 5000n), entrada('f', 13n, 900n)];
      for (let i = 1n; i <= 5n; i += 1n) movimientos.push(salida(`s${i}`, 1n + ((vuelta * i) % 17n)));
      const parte = (vuelta % 2n === 0n ? -1n : 1n) * (vuelta * 97n);
      movimientos.push(flete('e', parte));
      for (const metodo of ['promedio_ponderado', 'peps'] as const) {
        const r = correr(metodo, movimientos);
        const salidas = (r.porSalida ?? []).reduce((suma, p) => suma + p.monto, 0n);
        expect(r.costo + salidas + sinSalida(r)).toBe(parte);
        expect(sinSalida(r)).toBe(0n);
      }
    }
  });

  it('encadena las salidas anteriores y posteriores a un cambio de método', () => {
    const movimientos = [
      entrada('e', 10n, 1000n),
      salida('s1', 5n, '2026-02-01'),
      salida('s2', 2n, '2027-02-01'),
      flete('e', 1000n, '2027-03-01'),
    ];
    const tramos = [
      { desde: '0000-01-01', metodo: 'promedio_ponderado' as const },
      { desde: '2027-01-01', metodo: 'peps' as const },
    ];
    const r = del(recalcularPorTramos(movimientos, tramos).resultados);

    expect(montos(r)).toEqual([
      ['s1', 500n],
      ['s2', 200n],
    ]);
    expect([r.costo, sinSalida(r)]).toEqual([300n, 0n]);
  });
});

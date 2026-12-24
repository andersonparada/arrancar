import { describe, expect, it } from 'vitest';
import { lineasMedidas, medida, medir, orden } from './disputa-de-embargos.soporte.js';
import { MAXIMO_DE_ORDENES } from './dudas-de-la-orden.js';

/** Órdenes del mismo día; las primeras `dudosas`, con un cambio de cuota por autorizar. */
function muchas(cuantas: number, dudosas = 0) {
  const descuentos = Array.from({ length: cuantas }, (_, i) => orden(`o${i}`, '2026-01-10', { cuota: 1_000 }));
  const ordenes = descuentos.map((d, i) => medida(d, i < dudosas ? { pediria: { ...d, cuota: 500 } } : {}));
  return { descuentos, ordenes };
}

/** Lo medido de varias órdenes y por qué no se midió, si no se midió. */
function medirTodas({ descuentos, ordenes }: ReturnType<typeof muchas>) {
  const lineas = lineasMedidas(descuentos, { ordenes });
  return {
    medidas: lineas.map((l) => [l.monto, l.medicionDeEmbargo!.enDisputa]),
    sinMedir: lineas[0]!.medicionDeEmbargo!.datos.sinMedir,
  };
}

const todoEnDisputa = (medidas: number[][]) => medidas.every(([monto, enDisputa]) => enDisputa === monto);

describe('los topes de la medición', () => {
  it('hasta el tope de órdenes y de combinaciones se miden todas', () => {
    const { medidas, sinMedir } = medirTodas(muchas(MAXIMO_DE_ORDENES, 6));

    expect(sinMedir).toBeNull();
    expect(medidas[0]).toEqual([1_000, 500]);
    expect(medidas.at(-1)).toEqual([1_000, 0]); // "o9": por texto queda de última y no tiene dudas
  });

  it('pasado el tope de combinaciones no se enumeran y todo lo retenido queda en disputa', () => {
    const { medidas, sinMedir } = medirTodas(muchas(7, 7));

    expect(sinMedir).toBe('demasiadas_combinaciones');
    expect(medidas).toHaveLength(7);
    expect(todoEnDisputa(medidas)).toBe(true);
    expect(medidas[0]).toEqual([1_000, 1_000]);
  });

  it.each([
    [MAXIMO_DE_ORDENES + 1, 0],
    [200, 6],
    [1_000, 0],
  ])('con %i órdenes (%i dudosas) no se mide y todo queda en disputa enseguida', (cuantas, dudosas) => {
    const inicio = performance.now();
    const { medidas, sinMedir } = medirTodas(muchas(cuantas, dudosas));

    expect(performance.now() - inicio).toBeLessThan(2_000);
    expect(sinMedir).toBe('demasiadas_ordenes');
    expect(medidas).toHaveLength(cuantas);
    expect(todoEnDisputa(medidas)).toBe(true);
    expect(medidas[0]).toEqual([1_000, 1_000]);
  });

  it('las órdenes que no piden nada en el recibo no cuentan para los topes', () => {
    const dos = muchas(2);
    const futuras = Array.from({ length: 40 }, (_, i) => {
      const futura = orden(`f${i}`, '2026-01-02', { fechaDeInicio: '2027-01-01' });
      return medida(futura, { pediria: { ...futura, cuota: 1 } });
    });

    const { medidas, sinMedir } = medirTodas({ ...dos, ordenes: [...futuras, ...dos.ordenes] });

    expect(sinMedir).toBeNull();
    expect(medidas).toEqual([
      [1_000, 0],
      [1_000, 0],
    ]);
  });

  it('lo fijado a mano en una orden que todavía no pide nada queda todo en disputa', () => {
    const futura = orden('f', '2026-01-02', { fechaDeInicio: '2027-01-01' });

    expect(medir([futura, orden('a', '2026-01-05')], { ajustes: { f: 5_000 } })['f']).toEqual([5_000, 5_000]);
  });
});

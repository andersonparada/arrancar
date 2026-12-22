import { describe, expect, it } from 'vitest';
import type { LineaCalculada } from './calculo/salida.js';
import { cargasDeCosto } from './reparto-de-costo.js';

describe('las cargas del costo de la mano de obra (§37.18)', () => {
  it('no incluyen la cuota laboral que asume la empresa', () => {
    const lineas = [
      { naturaleza: 'igss_patronal', monto: 10_670 },
      { naturaleza: 'igss_laboral_asumida', monto: 4_830 },
    ] as LineaCalculada[];

    expect(cargasDeCosto({ aportes: 15_500, provisiones: 1_000 }, lineas)).toBe(11_670);
  });
});

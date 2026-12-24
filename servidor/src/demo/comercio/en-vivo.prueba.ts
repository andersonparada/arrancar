import { describe, expect, it } from 'vitest';
import { articuloDe, desgloseDeBilletes, despuesDelGuion, margenDeLaLinea, totalDeLaVenta } from './en-vivo.js';

describe('lo que se hace en vivo en el comercio', () => {
  it('vende Q256.00 y suma el margen de cada línea', () => {
    expect(totalDeLaVenta()).toBe(25_600);
    expect(846_218 + margenDeLaLinea(articuloDe('CEM'), 2)).toBe(848_782);
    expect(186_211 + margenDeLaLinea(articuloDe('FOC'), 3)).toBe(187_904);
  });

  it('escribe lo contado con los billetes y monedas que hay', () => {
    expect(desgloseDeBilletes(45_500)).toEqual([
      { denominacionCentavos: 20_000, cantidad: 2 },
      { denominacionCentavos: 5_000, cantidad: 1 },
      { denominacionCentavos: 500, cantidad: 1 },
    ]);
    expect(desgloseDeBilletes(37)).toEqual([
      { denominacionCentavos: 25, cantidad: 1 },
      { denominacionCentavos: 10, cantidad: 1 },
      { denominacionCentavos: 1, cantidad: 2 },
    ]);
  });

  it('deja las cifras del guion como quedan al terminar', () => {
    const antes = { porCobrar: 2_456_000, porPagar: 2_004_800, banco: 4_629_688, existencia: 1_000_000 };
    expect(despuesDelGuion(antes)).toEqual({
      porCobrar: 2_356_000,
      porPagar: 80_640,
      banco: 2_724_888,
      existencia: 1_053_400,
    });
    expect(despuesDelGuion({ ...antes, existencia: null }).existencia).toBeNull();
  });
});

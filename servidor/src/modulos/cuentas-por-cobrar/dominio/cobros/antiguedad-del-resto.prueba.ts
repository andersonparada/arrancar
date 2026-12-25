import { describe, expect, it } from 'vitest';
import { repartirElResto } from './antiguedad-del-resto.js';

const HOY = '2027-01-31';
const VENTAS = [
  { fecha: '2027-01-30', centavos: 10_000 },
  { fecha: '2027-01-25', centavos: 5_000 },
  { fecha: '2026-12-01', centavos: 50_000 },
];

describe('antigüedad estimada de lo guardado sin recibo', () => {
  it('reparte el resto entre las ventas más nuevas', () => {
    const { porTramo, sinTramoCentavos } = repartirElResto(18_000, VENTAS, HOY);

    expect(porTramo).toEqual({ hasta_2_dias: 10_000, de_3_a_7_dias: 5_000, de_8_a_30_dias: 0, mas_de_30_dias: 3_000 });
    expect(sinTramoCentavos).toBe(0);
  });

  it('lo que las ventas no explican y un resto negativo van sin antigüedad', () => {
    expect(repartirElResto(70_000, VENTAS, HOY).sinTramoCentavos).toBe(5_000);
    const negativo = repartirElResto(-3_000, VENTAS, HOY);
    expect(negativo.sinTramoCentavos).toBe(-3_000);
    expect(Object.values(negativo.porTramo)).toEqual([0, 0, 0, 0]);
  });
});

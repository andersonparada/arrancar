import { describe, expect, it } from 'vitest';
import type { ProductoParaRepartir } from '../../../dominio/reparto-conjunto.js';
import { subproductoEsImportante } from './subproducto-importante.js';

const rastrojo = (costosDeVentaCentesimas: number): ProductoParaRepartir => ({
  papel: 'subproducto',
  cantidad: 1_000_000n,
  precioMicro: 10_000_000n,
  costosDeVentaCentesimas,
});

/** 100 unidades a Q10 = Q1,000 brutos de rastrojo contra Q9,000 del ciclo antes de esta cosecha. */
const medir = (costosDeVentaCentesimas: number, umbralPorCiento = 10) =>
  subproductoEsImportante({
    productos: [rastrojo(costosDeVentaCentesimas)],
    acumulado: { totalCentavos: 900_000, subproductosCentavos: 0 },
    umbralPorCiento,
  });

describe('subproductoEsImportante, en valor neto', () => {
  it('sin costos de venta, el valor neto es el de referencia', () => {
    expect(medir(0, 9.99)).toBe(true);
    expect(medir(0, 10)).toBe(false);
  });

  it('los costos de venta rebajan el subproducto y también el total (nulo cuenta como cero)', () => {
    expect(medir(5_000, 5.27)).toBe(false);
    expect(medir(5_000, 5.26)).toBe(true);
  });
});

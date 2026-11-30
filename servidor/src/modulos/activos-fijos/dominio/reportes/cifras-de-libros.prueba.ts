import { describe, expect, it } from 'vitest';
import { activoNetoContable, cifrasDeLibros, estaTotalmenteDepreciado } from './cifras-de-libros.js';

const pickUp = {
  costoCentavos: 25_000_000,
  baseFiscalCentavos: 25_000_000,
  acumuladaContableCentavos: 3_750_000,
  acumuladaFiscalCentavos: 4_166_667,
};

describe('cifras de los dos libros', () => {
  it('el valor en libros es costo menos acumulada contable y el fiscal, base menos acumulada fiscal', () => {
    expect(cifrasDeLibros(pickUp)).toEqual({
      valorEnLibrosCentavos: 21_250_000,
      valorFiscalPorDepreciarCentavos: 20_833_333,
      diferenciaTemporariaCentavos: 416_667,
    });
  });

  it('la diferencia temporaria es positiva si el libro vale más que el fiscal y negativa si vale menos', () => {
    const fiscalAdelantado = { ...pickUp, acumuladaContableCentavos: 0, acumuladaFiscalCentavos: 5_000_000 };
    const contableAdelantado = { ...pickUp, acumuladaContableCentavos: 5_000_000, acumuladaFiscalCentavos: 0 };

    expect(cifrasDeLibros(fiscalAdelantado).diferenciaTemporariaCentavos).toBe(5_000_000);
    expect(cifrasDeLibros(contableAdelantado).diferenciaTemporariaCentavos).toBe(-5_000_000);
  });

  it('el activo neto contable suma costo menos depreciación acumulada contable de todos', () => {
    const terreno = {
      costoCentavos: 10_000_000,
      baseFiscalCentavos: 10_000_000,
      acumuladaContableCentavos: 0,
      acumuladaFiscalCentavos: 0,
    };

    expect(activoNetoContable([pickUp, terreno])).toBe(31_250_000);
    expect(activoNetoContable([])).toBe(0);
  });

  it('está totalmente depreciado cuando el valor en libros llega a su residual; sin costo, no', () => {
    const agotado = { ...pickUp, acumuladaContableCentavos: 22_500_000 };

    expect(estaTotalmenteDepreciado(agotado, 2_500_000)).toBe(true);
    expect(estaTotalmenteDepreciado(pickUp, 2_500_000)).toBe(false);
    expect(estaTotalmenteDepreciado({ ...pickUp, costoCentavos: 0, acumuladaContableCentavos: 0 }, 0)).toBe(false);
  });
});

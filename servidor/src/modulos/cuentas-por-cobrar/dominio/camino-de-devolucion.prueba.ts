import { describe, expect, it } from 'vitest';
import { caminoDeLaDevolucion, tipoDeNotaDe } from './camino-de-devolucion.js';

const cf = { claseDeReceptor: 'cf', conFicha: false, notasAConsumidorFinal: false, anulableEnLinea: true } as const;

describe('el camino de una devolución con certificador', () => {
  it('con NIT o CUI se pide la nota, aunque ya no se pueda anular', () => {
    for (const claseDeReceptor of ['nit', 'cui'] as const) {
      expect(caminoDeLaDevolucion({ ...cf, claseDeReceptor, anulableEnLinea: false })).toBe('nota_del_certificador');
    }
  });

  it('a consumidor final, en plazo se anula y se factura de nuevo; vencido, es extemporánea', () => {
    expect(caminoDeLaDevolucion(cf)).toBe('anular_y_facturar');
    expect(caminoDeLaDevolucion({ ...cf, anulableEnLinea: false })).toBe('extemporanea');
  });

  it('las notas a consumidor final, si la instalación las admite, exigen ficha', () => {
    expect(caminoDeLaDevolucion({ ...cf, notasAConsumidorFinal: true, conFicha: true })).toBe('nota_del_certificador');
    expect(caminoDeLaDevolucion({ ...cf, notasAConsumidorFinal: true })).toBe('anular_y_facturar');
  });

  it('la factura de pequeño contribuyente se rebaja con nota de abono', () => {
    expect(['FPEQ', 'FCAP', 'FACT', 'FCAM'].map(tipoDeNotaDe)).toEqual(['NABN', 'NABN', 'NCRE', 'NCRE']);
  });
});

import { describe, expect, it } from 'vitest';
import {
  exigirInteresDeLaNota,
  razonParaNoHacerNota,
  tipoDeNotaDeVenta,
  tratamientoDeLaNota,
  type VentaParaNota,
} from './nota-de-venta.js';
import type { LineaPorCertificar } from './documento-por-certificar.js';

const venta: VentaParaNota = {
  estado: 'vigente',
  estadoFiscal: 'certificado',
  entregada: true,
  clienteId: 'c1',
  claseDeReceptor: 'nit',
  facturaVigente: true,
  notasAConsumidorFinal: false,
};

const linea = (cambios: Partial<LineaPorCertificar>) => ({
  ...({ claseFiscal: 'gravada', escenarioDeExencion: null } as LineaPorCertificar),
  ...cambios,
});

describe('nota de débito y rebaja', () => {
  it('la de débito siempre es NDEB; la rebaja, la nota que rebaja esa factura', () => {
    expect(tipoDeNotaDeVenta('debito', 'FPEQ')).toBe('NDEB');
    expect(tipoDeNotaDeVenta('rebaja', 'FACT')).toBe('NCRE');
    expect(tipoDeNotaDeVenta('rebaja', 'FPEQ')).toBe('NABN');
  });

  it('cabe en una venta certificada con ficha y NIT', () => {
    expect(razonParaNoHacerNota(venta)).toBeNull();
  });

  it.each([
    [{ estado: 'anulada' as const }],
    [{ facturaVigente: false }],
    [{ estadoFiscal: 'por_certificar' }],
    [{ entregada: false }],
    [{ clienteId: null }],
    [{ claseDeReceptor: 'cf' as const }],
  ])('no cabe con %o', (cambios) => {
    expect(razonParaNoHacerNota({ ...venta, ...cambios })).not.toBeNull();
  });

  it('a consumidor final solo si la instalación lo admite', () => {
    expect(razonParaNoHacerNota({ ...venta, claseDeReceptor: 'cf', notasAConsumidorFinal: true })).toBeNull();
  });

  it('hereda la clase fiscal si la venta es toda igual; mezclada, va gravada', () => {
    const exenta = linea({ claseFiscal: 'exenta', escenarioDeExencion: 9 });
    expect(tratamientoDeLaNota([exenta, exenta])).toEqual({ claseFiscal: 'exenta', escenarioDeExencion: 9 });
    expect(tratamientoDeLaNota([exenta, linea({})])).toEqual({ claseFiscal: 'gravada', escenarioDeExencion: null });
  });

  it('el interés va solo en la de débito y hasta lo pendiente', () => {
    expect(() => exigirInteresDeLaNota({ clase: 'debito', montoCentavos: 500 }, 500)).not.toThrow();
    expect(() => exigirInteresDeLaNota({ clase: 'debito', montoCentavos: 501 }, 500)).toThrow('Q5.00');
    expect(() => exigirInteresDeLaNota({ clase: 'rebaja', montoCentavos: 1 }, 500)).toThrow('nota de débito');
    expect(() => exigirInteresDeLaNota({ clase: 'debito', montoCentavos: 1 }, null)).toThrow('intereses');
  });
});

import { describe, expect, it } from 'vitest';
import {
  avisosDelMonto,
  exigirInteresDeLaNota,
  lineasPorElegir,
  razonParaNoHacerNota,
  tipoDeNotaDeVenta,
  avisosDelTratamientoDelInteres,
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

  const gravada = linea({ lineaId: 'g', totalCentavos: 11_200 });
  const exenta = linea({ lineaId: 'e', claseFiscal: 'exenta', escenarioDeExencion: 9, totalCentavos: 20_000 });
  const comoLaExenta = { claseFiscal: 'exenta', escenarioDeExencion: 9 };

  it('hereda el tratamiento de la factura si es uno solo, sin preguntar', () => {
    expect(tratamientoDeLaNota([exenta, exenta])).toEqual(comoLaExenta);
    expect(lineasPorElegir([exenta, exenta])).toEqual([]);
  });

  it('con gravado y exento (caso I) pide la línea y hereda la suya; nunca supone gravada', () => {
    expect(lineasPorElegir([gravada, exenta])).toHaveLength(2);
    expect(() => tratamientoDeLaNota([gravada, exenta])).toThrow('elija la línea');
    expect(() => tratamientoDeLaNota([gravada, exenta], 'otra')).toThrow('elija la línea');
    expect(tratamientoDeLaNota([gravada, exenta], 'e')).toEqual(comoLaExenta);
    expect(tratamientoDeLaNota([gravada, exenta], 'g')).toEqual({ claseFiscal: 'gravada', escenarioDeExencion: null });
  });

  it('dos escenarios de exención también se eligen', () => {
    const otra = linea({ lineaId: 'o', claseFiscal: 'exenta', escenarioDeExencion: 3 });
    expect(() => tratamientoDeLaNota([exenta, otra])).toThrow('elija la línea');
    expect(tratamientoDeLaNota([exenta, otra], 'o')).toEqual({ claseFiscal: 'exenta', escenarioDeExencion: 3 });
  });

  it('el combo no cuenta: se factura lo que lo compone', () => {
    const combo = linea({ tipo: 'combo' });
    expect(tratamientoDeLaNota([combo, exenta, exenta])).toEqual(comoLaExenta);
    expect(lineasPorElegir([combo, exenta])).toEqual([]);
  });

  it('el interés va solo en la de débito y hasta lo pendiente', () => {
    expect(() => exigirInteresDeLaNota({ clase: 'debito', montoCentavos: 500 }, 500)).not.toThrow();
    expect(() => exigirInteresDeLaNota({ clase: 'debito', montoCentavos: 501 }, 500)).toThrow('Q5.00');
    expect(() => exigirInteresDeLaNota({ clase: 'rebaja', montoCentavos: 1 }, 500)).toThrow('nota de débito');
    expect(() => exigirInteresDeLaNota({ clase: 'debito', montoCentavos: 1 }, null)).toThrow('intereses');
  });
});

describe('una nota de débito mayor que la factura', () => {
  it('se avisa; igual a la factura o una rebaja, no', () => {
    expect(avisosDelMonto('debito', 112001, 112000)[0]).toContain('revise que no sobre un cero');
    expect(avisosDelMonto('debito', 112000, 112000)).toEqual([]);
    expect(avisosDelMonto('rebaja', 500000, 112000)).toEqual([]);
  });
});

describe('el IVA del interés', () => {
  const gravada = linea({ lineaId: 'g' });
  const exenta = linea({ lineaId: 'e', claseFiscal: 'exenta', escenarioDeExencion: 9 });

  it('hereda el de la venta; si mezcla, va todo como gravado sin preguntar la línea', () => {
    expect(tratamientoDeLaNota([exenta], null, true)).toEqual({ claseFiscal: 'exenta', escenarioDeExencion: 9 });
    expect(tratamientoDeLaNota([gravada, exenta], 'e', true)).toEqual({
      claseFiscal: 'gravada',
      escenarioDeExencion: null,
    });
    expect(avisosDelTratamientoDelInteres([gravada, exenta], 'heredar')[0]).toContain('como gravado');
  });

  it('sobre lo exento avisa que lo confirme con su contador, o manda a factura aparte si la empresa lo grava', () => {
    expect(avisosDelTratamientoDelInteres([exenta], 'heredar')[0]).toContain('contador');
    expect(() => avisosDelTratamientoDelInteres([exenta], 'gravar')).toThrow('factura aparte');
    expect(avisosDelTratamientoDelInteres([gravada], 'gravar')).toEqual([]);
  });
});

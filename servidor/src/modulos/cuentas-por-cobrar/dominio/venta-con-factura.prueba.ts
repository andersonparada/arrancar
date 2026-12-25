import { describe, expect, it } from 'vitest';
import type { CalculoDeVenta, LineaCalculada } from './calculo-de-lineas.js';
import { exigirCobroDentroDelNeto, exigirReglasDeLaFactura, lineasParaElLibro } from './venta-con-factura.js';

const linea = (cambios: Partial<LineaCalculada> = {}) =>
  ({
    tipo: 'articulo',
    descripcion: 'Maíz',
    conceptoDeIngresoId: 'concepto',
    claseFiscal: 'gravada',
    ...cambios,
  }) as LineaCalculada;

const calculo = (lineas: LineaCalculada[]) => ({ lineas, totalEnCentavos: 205_273 }) as CalculoDeVenta;
const reglas = { tipoDte: 'FACT', condicion: 'contado', totalEscritoEnCentavos: 205_273 } as const;

describe('las reglas de la venta con factura', () => {
  it('el total escrito es exactamente el de las líneas', () => {
    expect(() => exigirReglasDeLaFactura(calculo([linea()]), reglas)).not.toThrow();
    expect(() => exigirReglasDeLaFactura(calculo([linea()]), { ...reglas, totalEscritoEnCentavos: 205_272 })).toThrow(
      'no es el que suman las líneas',
    );
  });

  it('no admite FCAM de contado ni combos', () => {
    expect(() => exigirReglasDeLaFactura(calculo([linea()]), { ...reglas, tipoDte: 'FCAM' })).toThrow('cambiaria');
    expect(() => exigirReglasDeLaFactura(calculo([linea({ tipo: 'combo' })]), reglas)).toThrow('combo');
  });

  it('cada línea va al libro con su concepto, que es obligatorio', () => {
    expect(lineasParaElLibro([linea()], [100])).toEqual([
      { conceptoDeIngresoId: 'concepto', descripcion: 'Maíz', totalCentavos: 100, claseFiscal: 'gravada' },
    ]);
    expect(() => lineasParaElLibro([linea({ conceptoDeIngresoId: null })], [100])).toThrow('concepto de ingreso');
  });

  it('con retención no se cobra más que el neto', () => {
    const cobro = { totalEnCentavos: 1_120_000, retencionesEnCentavos: 78_000 };

    expect(() => exigirCobroDentroDelNeto({ ...cobro, pagadoEnCentavos: 1_042_000 })).not.toThrow();
    expect(() => exigirCobroDentroDelNeto({ ...cobro, pagadoEnCentavos: 1_042_001 })).toThrow('le retiene');
  });
});

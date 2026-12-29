import { describe, expect, it } from 'vitest';
import {
  abonosDeLaCambiaria,
  aLineaDeDocumento,
  emitidoEn,
  lineasFacturables,
  precioUnitarioDeLaLinea,
  type LineaPorCertificar,
} from './documento-por-certificar.js';

const linea = (cambios: Partial<LineaPorCertificar> = {}): LineaPorCertificar => ({
  tipo: 'articulo',
  descripcion: 'Maíz',
  cantidad: '10.0000',
  precioUnitarioCentavos: 11_200,
  descuentoCentavos: 0,
  totalCentavos: 112_000,
  claseFiscal: 'gravada',
  escenarioDeExencion: null,
  conceptoDeIngresoId: 'c',
  ...cambios,
});

describe('las líneas del documento', () => {
  it('escriben la cantidad sin ceros de sobra, sin tocar los de un entero', () => {
    expect(aLineaDeDocumento(linea()).cantidad).toBe('10');
    expect(aLineaDeDocumento(linea({ cantidad: '2.5000', totalCentavos: 28_000 })).cantidad).toBe('2.5');
    expect(aLineaDeDocumento(linea({ cantidad: '100' })).cantidad).toBe('100');
  });

  it('dejan el precio de la venta si da lo cobrado, contando el descuento', () => {
    expect(precioUnitarioDeLaLinea(linea())).toBe('112.00');
    expect(precioUnitarioDeLaLinea(linea({ descuentoCentavos: 2_000, totalCentavos: 110_000 }))).toBe('112.00');
  });

  it('reparten lo cobrado con diez decimales si el precio no lo da', () => {
    const repartida = linea({ cantidad: '3.0000', precioUnitarioCentavos: 500, totalCentavos: 1_000 });

    expect(precioUnitarioDeLaLinea(repartida)).toBe('3.3333333333');
  });

  it('dicen bien o servicio y no llevan la línea del combo', () => {
    expect(aLineaDeDocumento(linea({ tipo: 'servicio' })).clase).toBe('servicio');
    expect(lineasFacturables([linea({ tipo: 'combo' }), linea()])).toHaveLength(1);
  });
});

describe('el encabezado del documento', () => {
  it('lleva la hora de Guatemala en el día de emisión', () => {
    expect(emitidoEn('2026-12-29', new Date('2026-12-30T02:15:30Z'))).toBe('2026-12-29T20:15:30-06:00');
  });

  it('pone un abono por lo que falta, y ninguno si no falta', () => {
    expect(abonosDeLaCambiaria(5_000, '2027-01-28')).toEqual([
      { numero: 1, venceEl: '2027-01-28', montoCentavos: 5_000 },
    ]);
    expect(abonosDeLaCambiaria(0, '2027-01-28')).toEqual([]);
  });
});

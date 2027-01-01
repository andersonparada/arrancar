import { describe, expect, it } from 'vitest';
import {
  exigirVentasDelDia,
  netoDeLaVenta,
  TOPE_DE_VENTA_MENOR,
  topeDeVentaMenorEn,
  type FacturaDelDiaPorRevisar,
  type VentaDelDiaQueSeLiga,
} from './factura-del-dia.js';

const venta = (cambios: Partial<VentaDelDiaQueSeLiga> = {}): VentaDelDiaQueSeLiga => ({
  ...{ numero: '1', fecha: '2027-02-05', cajaId: 'uno', clienteId: null, cargoId: null, motivo: null },
  ...{ inscrita: true, regimenIva: 'pequeno_contribuyente', felExterna: false, localidadId: 'finca' },
  ...{ totalCentavos: 4999, totalOriginalCentavos: 4999, conSaldo: false, lineas: [{ tipo: 'bien' }] },
  ...cambios,
});

const factura = (cambios: Partial<FacturaDelDiaPorRevisar> = {}): FacturaDelDiaPorRevisar => ({
  ...{ fecha: '2027-02-05', localidadId: null, motivo: null, tope: TOPE_DE_VENTA_MENOR },
  ...cambios,
});

describe('el límite de la venta menor', () => {
  it('es el vigente el día de la entrega, y un número suelto rige desde 2012', () => {
    const tabla = { '2012-02-25': 50, '2027-07-01': 75 };

    expect(topeDeVentaMenorEn(tabla, '2027-06-30')).toBe(5000);
    expect(topeDeVentaMenorEn(tabla, '2027-07-01')).toBe(7500);
    expect(topeDeVentaMenorEn(60, '2027-01-01')).toBe(6000);
    expect(topeDeVentaMenorEn(tabla, '2012-01-01')).toBeNull();
  });
});

describe('las ventas de la factura del día', () => {
  it('admite fiadas, de cliente, devueltas en parte y de varias cajas del establecimiento', () => {
    const ventas = [
      venta(),
      venta({ cajaId: 'dos', cargoId: 'cargo', clienteId: 'cliente', conSaldo: true }),
      venta({ motivo: 'con_devolucion', totalCentavos: 1000 }),
    ];

    expect(exigirVentasDelDia(ventas, factura())).toEqual({ desde: '2027-02-05', hasta: '2027-02-05', motivo: null });
  });

  it.each([
    ['de Q50.00 exactos', { totalCentavos: 5000, totalOriginalCentavos: 5000 }, 'Q50.00 o más'],
    ['devuelta hasta quedar menor', { totalCentavos: 4500, totalOriginalCentavos: 6000 }, 'su propia factura'],
    ['de otro régimen', { regimenIva: 'general' }, 'pequeño contribuyente'],
    ['del régimen electrónico', { regimenIva: 'pequeno_contribuyente_electronico' }, 'pequeño contribuyente'],
    ['facturada fuera', { felExterna: true }, 'factura hecha fuera'],
    ['con castigo', { motivo: 'con_castigo' as const }, 'castigada'],
    ['un servicio sin cobrar', { conSaldo: true, lineas: [{ tipo: 'servicio' }] }, 'al cobrarlo'],
    ['posterior a la factura', { fecha: '2027-02-06' }, 'después'],
    ['de una caja que no se ve', { oculta: true }, 'cajas que usted ve'],
  ])('rechaza la venta %s', (_caso, cambios, mensaje) => {
    expect(() => exigirVentasDelDia([venta(cambios)], factura())).toThrow(mensaje);
  });

  it('rechaza dos establecimientos, dos meses y más de 500 ventas', () => {
    expect(() => exigirVentasDelDia([venta(), venta({ localidadId: null })], factura())).toThrow('establecimientos');
    expect(() => exigirVentasDelDia([venta(), venta({ fecha: '2027-01-31' })], factura())).toThrow('meses');
    expect(() =>
      exigirVentasDelDia(
        Array.from({ length: 501 }, () => venta()),
        factura(),
      ),
    ).toThrow('500');
  });

  it('varios días de un mes solo con motivo', () => {
    const ventas = [venta(), venta({ fecha: '2027-02-03' })];

    expect(() => exigirVentasDelDia(ventas, factura())).toThrow('motivo');
    expect(exigirVentasDelDia(ventas, factura({ motivo: 'Ya estaba emitida' }))).toMatchObject({
      desde: '2027-02-03',
      hasta: '2027-02-05',
    });
  });
});

describe('lo que queda de una venta', () => {
  it('no cuenta otra vez los componentes de un combo', () => {
    const linea = { lineaDeComboId: null, totalCentavos: 2000, devueltaCentavos: 0 };
    const componente = { ...linea, lineaDeComboId: 'combo', totalCentavos: 1000 };

    expect(netoDeLaVenta([{ ...linea, totalCentavos: 4000, devueltaCentavos: 2000 }, componente, componente])).toBe(
      2000,
    );
  });
});

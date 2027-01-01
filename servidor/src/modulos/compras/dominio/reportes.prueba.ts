import { describe, expect, it } from 'vitest';
import { pedidoPorLlegar } from './pedido-por-llegar.js';
import type { LineaDeReporte } from './reportes/linea-de-reporte.js';
import { atrasoDe, reporteDeOrdenes } from './reportes/ordenes.js';
import { reporteSinFactura } from './reportes/sin-factura.js';
import { reporteSinOrden } from './reportes/sin-orden.js';

const linea = ({ recibidaNeta, ...cambios }: Partial<LineaDeReporte> = {}): LineaDeReporte => ({
  ...{ orden: '1', proveedor: 'Agro', fecha: '2027-01-02', fechaEsperada: '2027-01-10', moneda: 'GTQ' },
  ...{ descripcion: 'Urea', articuloId: 'urea', unidadId: 'qq', unidad: 'Quintal', entraABodega: true },
  ...{ pedida: '40.0000', recibida: '25.0000', facturada: '0.0000', pendiente: '15.0000' },
  ...{ total: '11200.00', recibidaDesde: '2027-01-08' },
  ...cambios,
  recibidaNeta: recibidaNeta ?? cambios.recibida ?? '25.0000',
});

const pedido = { cuales: 'todas', hoy: '2027-01-15', conPrecios: true } as const;

describe('el atraso', () => {
  it('cuenta desde la fecha esperada y solo si todavía falta algo', () => {
    expect(atrasoDe(linea(), '2027-01-15')).toBe(5);
    expect(atrasoDe(linea(), '2027-01-10')).toBeNull();
    expect(atrasoDe(linea({ pendiente: '0.0000' }), '2027-01-15')).toBeNull();
    expect(atrasoDe(linea({ fechaEsperada: null }), '2027-01-15')).toBeNull();
  });
});

describe('pedido, recibido y facturado', () => {
  it('vale lo que falta en proporción al total pactado y no inventa precios por confirmar', () => {
    const { filas } = reporteDeOrdenes([linea(), linea({ orden: '2', total: null })], pedido);

    expect(filas.map((f) => f.slice(-2))).toEqual([
      ['11200.00', '4200.00'],
      [null, null],
    ]);
  });

  it('«pendientes» y «atrasadas» dejan fuera lo que ya llegó', () => {
    const completa = linea({ orden: '2', pendiente: '0.0000' });
    const aTiempo = linea({ orden: '3', fechaEsperada: '2027-02-01' });
    const ordenes = (cuales: 'pendientes' | 'atrasadas') =>
      reporteDeOrdenes([completa, aTiempo, linea()], { ...pedido, cuales }).filas.map((f) => f[1]);

    expect(ordenes('pendientes')).toEqual(['1', '3']);
    expect(ordenes('atrasadas')).toEqual(['1']);
  });
});

describe('recibido sin factura fuera de bodega', () => {
  it('deja fuera lo de bodega y lo ya facturado', () => {
    const lineas = [
      linea(),
      linea({ orden: '2', entraABodega: false, facturada: '25.0000' }),
      linea({ orden: '3', entraABodega: false, facturada: '5.0000' }),
    ];

    const { filas } = reporteSinFactura(lineas, { hoy: '2027-01-15', conPrecios: false, bodegaAparte: true });

    expect(filas.map((f) => [f[1], f[5], f.at(-1)])).toEqual([['3', '7', '20.0000']]);
  });

  it('lo devuelto con nota de crédito que no se repone no espera factura', () => {
    const devuelta = { entraABodega: false, recibida: '40.0000', recibidaNeta: '30.0000', facturada: '30.0000' };
    const pedido = { hoy: '2027-01-15', conPrecios: false, bodegaAparte: true };

    expect(reporteSinFactura([linea(devuelta)], pedido).filas).toEqual([]);

    const { filas } = reporteSinFactura([linea({ ...devuelta, facturada: '20.0000' })], pedido);
    expect(filas.map((f) => f.slice(-3))).toEqual([['30.0000', '20.0000', '10.0000']]);
  });

  it('sin reporte de bodega aparte, lo de bodega también sale', () => {
    const { filas } = reporteSinFactura([linea()], { hoy: '2027-01-15', conPrecios: false, bodegaAparte: false });

    expect(filas.map((f) => f.at(-1))).toEqual(['25.0000']);
  });
});

describe('compras sin orden', () => {
  it('lo ligado entero no sale', () => {
    const documento = { fecha: '2027-01-02', tipo: 'recibo', numero: '9', proveedor: 'Agro', total: 50_000n };

    const { filas } = reporteSinOrden(
      [
        { ...documento, ligado: 50_000n },
        { ...documento, ligado: 10_000n },
      ],
      true,
    );

    expect(filas).toEqual([['Agro', 'Recibo 9', '2027-01-02', 'Solo una parte tiene orden', '500.00', '400.00']]);
  });
});

describe('lo pedido que aún no llega', () => {
  it('suma por producto y unidad, sin lo que no es del catálogo', () => {
    const lineas = [
      linea(),
      linea({ pendiente: '2.5000' }),
      linea({ unidadId: null, pendiente: '1.0000' }),
      linea({ articuloId: null }),
      linea({ articuloId: 'sal', pendiente: '0.0000' }),
    ];

    expect(pedidoPorLlegar(lineas)).toEqual([
      { articuloId: 'urea', unidadId: 'qq', cantidad: '17.5000' },
      { articuloId: 'urea', unidadId: null, cantidad: '1.0000' },
    ]);
  });
});

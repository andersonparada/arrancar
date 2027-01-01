import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { ReporteDeVentas } from '../../servicios/reportes-de-ventas.api';
import { columnasDeTarjeta, sinFilas } from '../reportes-de-cartera/tabla-de-cartera';
import { armarVista } from './armar-vista';

type Seccion = ReporteDeVentas['secciones'][number];

const seccion = (clave: string, columnas: string[], filas: Seccion['filas'] = []): Seccion => ({
  clave,
  titulo: clave,
  columnas: columnas.map((c) => ({ clave: c, titulo: c, tipo: 'texto' })),
  filas,
});

const VACIO = 'No hay ventas pendientes de factura a esa fecha.';

const reporte: ReporteDeVentas = {
  titulo: 'Ventas pendientes de factura',
  desde: null,
  hasta: '2027-01-31',
  filtros: '',
  parcial: false,
  notas: [VACIO, 'Coinciden.'],
  totales: [],
  secciones: [
    seccion('ventas', ['fecha', 'numero', 'caja', 'total', 'pendiente', 'estado']),
    seccion('facturasDelDia', ['factura', 'dias']),
    seccion('meses', ['mes', 'pendiente', 'falta']),
  ],
};

describe('vista de las ventas pendientes de factura', () => {
  beforeEach(() => setActivePinia(createPinia()));

  it('en el celular deja venta, fecha, estado y monto; las facturas del día van completas', () => {
    const [ventas, facturas, meses] = armarVista('ventas-pendientes-de-factura', reporte).secciones;

    expect(columnasDeTarjeta(ventas!.tabla).map((c) => c.clave)).toEqual(['numero', 'fecha', 'estado', 'pendiente']);
    expect(ventas!.tabla.columnas).toHaveLength(6);
    expect(columnasDeTarjeta(facturas!.tabla).map((c) => c.clave)).toEqual(['factura', 'dias']);
    expect(columnasDeTarjeta(meses!.tabla).map((c) => c.clave)).toEqual(['mes', 'pendiente', 'falta']);
  });

  it('sin nada lo dice una sola vez, como estado vacío', () => {
    const vista = armarVista('ventas-pendientes-de-factura', reporte);

    expect(vista.secciones.every(({ tabla }) => sinFilas(tabla))).toBe(true);
    expect(vista.sinDatos?.titulo).toBe(VACIO);
    expect(vista.avisos).toEqual(['Coinciden.']);
  });

  it('con el resumen del mes a la vista la nota se queda, porque no hay estado vacío', () => {
    const resumen = seccion('resumen', ['concepto', 'monto'], [{ concepto: 'Facturado', monto: '0.00' }]);
    const vista = armarVista('ventas-pendientes-de-factura', {
      ...reporte,
      secciones: [...reporte.secciones, resumen],
    });

    expect(vista.avisos).toContain(VACIO);
  });
});

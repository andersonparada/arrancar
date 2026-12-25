import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { VentaEnLista } from '../../servicios/tipos-de-lista-de-ventas';
import {
  consultaDeVentas,
  detallesDeLaVenta,
  filtrosInicialesDeVentas,
  hayFiltrosDeVentas,
  marcaDeLaVenta,
  tituloDeLaVenta,
} from './lista-de-ventas';

// Los formatos de fecha y monto leen la sesión (Pinia).
beforeEach(() => setActivePinia(createPinia()));

const venta: VentaEnLista = {
  id: 'v1',
  fecha: '2026-11-20',
  numero: 'CV-000007',
  conFactura: false,
  nombreDelCliente: 'Don Chepe',
  total: '1850.00',
  estado: 'vigente',
  entrega: 'entregada',
};

describe('la lista de ventas', () => {
  it('no manda los filtros vacíos ni los espacios sueltos', () => {
    const filtros = { ...filtrosInicialesDeVentas(), numero: ' 7 ', cliente: '   ', estado: 'anulada' as const };

    expect(consultaDeVentas(filtros, 2)).toEqual({ numero: '7', estado: 'anulada', pagina: 2, limite: 50 });
    expect(hayFiltrosDeVentas(filtros)).toBe(true);
    expect(hayFiltrosDeVentas(filtrosInicialesDeVentas())).toBe(false);
  });

  it('dice de cada venta la fecha, el total y el cliente, y la factura por su nombre', () => {
    expect(detallesDeLaVenta(venta).map((detalle) => detalle.etiqueta)).toEqual(['Fecha', 'Total', 'Cliente']);
    expect(tituloDeLaVenta(venta)).toBe('Venta CV-000007');
    expect(tituloDeLaVenta({ numero: 'A-12', conFactura: true })).toBe('Factura A-12');
  });

  it('marca solo lo anulado y lo que falta entregar', () => {
    expect(marcaDeLaVenta(venta)).toBeUndefined();
    expect(marcaDeLaVenta({ estado: 'vigente', entrega: 'pendiente' })).toBe('Por entregar');
    expect(marcaDeLaVenta({ estado: 'anulada', entrega: 'pendiente' })).toBe('Anulada');
  });
});

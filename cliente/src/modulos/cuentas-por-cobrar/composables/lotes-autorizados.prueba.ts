import { describe, expect, it } from 'vitest';
import type { ExistenciasDelMostrador, ProductoDelMostrador } from '../servicios/mostrador.api';
import type { LineaDelCarrito } from './edicion-de-venta';
import { catalogoDe, estadoDeProducto } from './existencias-del-mostrador';
import { ajustarLotes, problemaDeLotes } from './lineas-contra-existencia';

const queso: ProductoDelMostrador = {
  id: 'p1',
  nombre: 'Queso',
  codigo: null,
  tipo: 'articulo',
  precio: '10.00',
  categoriaDeVenta: null,
  activo: true,
  articuloId: 'a1',
  descarga: 'existencia',
  componentes: [],
};
const soloVencido = (loteVencido: 'bloquear' | 'autorizar'): ExistenciasDelMostrador => ({
  cajaId: 'c1',
  controlaExistencias: true,
  hoy: '2026-03-10',
  diasDeAviso: 7,
  sinExistencia: 'bloquear',
  loteVencido,
  problema: null,
  bodega: { id: 'b1', nombre: 'Central' },
  articulos: [
    {
      articuloId: 'a1',
      unidad: 'lb',
      disponible: '2',
      manejaLotes: true,
      lotes: [{ id: 'l1', codigo: 'A', fechaDeVencimiento: '2026-03-01', disponible: '2' }],
    },
  ],
});
const linea: LineaDelCarrito = {
  productoId: 'p1',
  nombre: 'Queso',
  precioEnCentavos: 1000,
  cantidad: '1',
  descuento: null,
};
const catalogo = catalogoDe([queso]);
const conElLote: LineaDelCarrito = {
  ...linea,
  lotes: [{ productoId: 'p1', modo: 'de_uno', reparto: { l1: '1' }, fueraDeLista: false }],
};

describe('lotes vencidos con autorización en el mostrador', () => {
  it('con «bloquear» no se puede sumar ni conservar el lote vencido', () => {
    const existencias = soloVencido('bloquear');
    expect(estadoDeProducto(queso, catalogo, { existencias: existencias }).bloqueo).toContain('vencido');
    expect(ajustarLotes([conElLote], catalogo, existencias)[0]?.lotes?.[0]?.reparto).toEqual({});
  });

  it('con «autorizar» se suma, nunca se propone solo y se conserva si la persona lo elige', () => {
    const existencias = soloVencido('autorizar');
    expect(estadoDeProducto(queso, catalogo, { existencias: existencias }).bloqueo).toBeNull();
    expect(ajustarLotes([linea], catalogo, existencias)[0]?.lotes?.[0]?.reparto).toEqual({});
    expect(problemaDeLotes([linea], catalogo, existencias)).toBe('Elija el lote de «Queso».');
    expect(ajustarLotes([conElLote], catalogo, existencias)[0]?.lotes?.[0]?.reparto).toEqual({ l1: '1' });
  });
});

import { describe, expect, it } from 'vitest';
import type { ArticuloParaProducto } from '../../servicios/articulos-para-productos.api';
import type { Destino } from '../../servicios/destinos.api';
import { opcionesDeProductos } from './opciones-de-productos';

const articulo = (nombre: string, extra: Partial<ArticuloParaProducto> = {}): ArticuloParaProducto => ({
  id: nombre,
  codigo: nombre.slice(0, 3).toUpperCase(),
  nombre,
  tipoDeInventario: 'producto_terminado',
  manejaLotes: true,
  unidadBaseNombre: 'Quintal',
  activo: true,
  ...extra,
});

const destino = (nombre: string, activo = true): Destino => ({ id: nombre, nombre, activo });

describe('opciones de la ventana de productos', () => {
  it('ofrece solo productos terminados activos, por nombre', () => {
    const { articulos } = opcionesDeProductos(
      [
        articulo('Tabaco'),
        articulo('Abono', { tipoDeInventario: 'suministros' }),
        articulo('Maíz'),
        articulo('Frijol', { activo: false }),
      ],
      [],
    );
    expect(articulos.map((opcion) => opcion.valor)).toEqual(['Maíz', 'Tabaco']);
  });

  it('los destinos activos van por nombre, después de «Cualquier destino»', () => {
    const { destinos } = opcionesDeProductos([], [destino('Venta'), destino('Autoconsumo'), destino('Viejo', false)]);
    expect(destinos.map((opcion) => opcion.texto)).toEqual(['Cualquier destino', 'Autoconsumo', 'Venta']);
    expect(destinos[0]!.valor).toBeNull();
  });

  it('lo inactivo que un producto ya usa sigue con su nombre', () => {
    const { articulos, destinos } = opcionesDeProductos(
      [articulo('Frijol', { activo: false }), articulo('Sorgo', { activo: false })],
      [destino('Silo', false), destino('Forraje verde', false)],
      [{ articuloId: 'Frijol', destinoId: 'Silo' }],
    );
    expect(articulos.map((opcion) => opcion.texto)).toEqual(['Frijol (FRI) (inactivo)']);
    expect(destinos.map((opcion) => opcion.texto)).toEqual(['Cualquier destino', 'Silo (inactivo)']);
  });
});

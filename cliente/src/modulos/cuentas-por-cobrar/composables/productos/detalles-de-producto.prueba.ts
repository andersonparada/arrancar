import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { Producto } from '../../servicios/productos.api';
import { detallesDeProducto } from './detalles-de-producto';

const PLATILLO = { tipo: 'platillo', precio: '35.00', precioAlVender: false, codigo: null } as unknown as Producto;

describe('la tarjeta de un producto', () => {
  beforeEach(() => setActivePinia(createPinia()));

  it('con recetas, «Se hace aquí (con receta)» ocupa todo el ancho para no recortarse', () => {
    expect(detallesDeProducto(PLATILLO, true)[0]).toMatchObject({ valor: 'Se hace aquí (con receta)', largo: true });
  });

  it('sin recetas la tarjeta queda como estaba', () => {
    expect(detallesDeProducto(PLATILLO, false)[0]).toEqual({ etiqueta: 'Tipo', valor: 'Platillo' });
  });
});

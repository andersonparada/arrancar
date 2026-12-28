import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { detalleDeRebajas } from './detalle-de-rebajas';
import {
  agregarAlCarrito,
  ponerCantidad,
  ponerDescuento,
  ponerPrecio,
  problemaDelCarrito,
  totalesDelCarrito,
  type ProductoParaAgregar,
} from './edicion-de-venta';
import { lineasPedidas } from './lineas-pedidas';
import { avisoDeRebaja, porUnidad, precioDistinto, seleccionarTodo, textoDelPrecio } from './precio-escrito';

const maiz = { id: 'm', nombre: 'Maíz', precioEnCentavos: 10_000 };

const conPrecio = (precio: string, producto: ProductoParaAgregar = maiz) =>
  ponerPrecio(ponerCantidad(agregarAlCarrito([], producto), producto.id, '2'), producto.id, precio);

describe('el precio escrito en el carrito', () => {
  beforeEach(() => setActivePinia(createPinia()));

  it('propone el normal y, sin cambiarlo, no manda precio', () => {
    const carrito = agregarAlCarrito([], maiz);
    expect(textoDelPrecio(carrito[0]!)).toBe('100.00');
    expect(lineasPedidas(carrito)[0]).not.toHaveProperty('precioAlVender');
    expect(lineasPedidas(conPrecio('100'))[0]).not.toHaveProperty('precioAlVender');
  });

  it('más bajo cambia el total, manda el precio y suma la rebaja que se autoriza', () => {
    const carrito = conPrecio('90');
    expect(totalesDelCarrito(carrito)).toEqual({ subtotal: 18_000, descuento: 0, rebaja: 2000, total: 18_000 });
    expect(lineasPedidas(carrito)[0]).toMatchObject({ cantidad: '2', precioAlVender: '90.00' });
    expect(detalleDeRebajas(carrito)[0]).toContain('normal');
    expect(avisoDeRebaja(carrito[0]!, false)).toContain('lo autoriza un encargado');
    expect(avisoDeRebaja(carrito[0]!, true)).not.toContain('encargado');
  });

  it('más alto no rebaja ni avisa', () => {
    const carrito = conPrecio('112');
    expect(totalesDelCarrito(carrito)).toEqual({ subtotal: 22_400, descuento: 0, total: 22_400 });
    expect(avisoDeRebaja(carrito[0]!, false)).toBeNull();
  });

  it('cero, vacío y precio con descuento no dejan cobrar', () => {
    expect(problemaDelCarrito(conPrecio('0'))).toContain('mayor que cero');
    expect(problemaDelCarrito(conPrecio(''))).toContain('mayor que cero');
    const conLosDos = ponerDescuento(conPrecio('90'), 'm', { tipo: 'monto', valor: '1' });
    expect(problemaDelCarrito(conLosDos)).toContain('no ambos');
  });

  it('un producto sin precio se autoriza por todo lo que se cobra', () => {
    const carrito = conPrecio('45', { ...maiz, precioEnCentavos: 0 });
    expect(totalesDelCarrito(carrito).rebaja).toBe(9000);
  });

  it('un combo o un menú del día no cambian de precio', () => {
    expect(precioDistinto(conPrecio('90', { ...maiz, esCombo: true })[0]!)).toBeNull();
    expect(precioDistinto(conPrecio('90', { ...maiz, menuId: 'x' })[0]!)).toBeNull();
  });

  it('al entrar en la casilla selecciona lo propuesto, para escribir encima', () => {
    const select = vi.fn();
    seleccionarTodo({ target: { select } } as unknown as Event);
    expect(select).toHaveBeenCalled();
  });

  it('la unidad se lee entera cuando su abreviatura no dice nada', () => {
    expect([porUnidad('qq'), porUnidad('u'), porUnidad(undefined)]).toEqual(['por qq', 'por unidad', 'por unidad']);
  });
});

import { describe, expect, it } from 'vitest';
import type { MenuDelMostrador, ProductoDelMostrador } from '../servicios/mostrador.api';
import type { LineaDelCarrito } from './edicion-de-venta';
import { avisosDeCupo, lineasConElMenuVigente, productosDelMenu } from './menu-del-mostrador';

const producto = (id: string, precio = '30.00'): ProductoDelMostrador => ({
  id,
  nombre: id,
  codigo: null,
  tipo: 'platillo',
  precio,
  categoriaDeVenta: null,
  activo: true,
  articuloId: null,
  descarga: 'ninguna',
  componentes: [],
});

const menu = (id: string, precio: string, queda: number | null = null): MenuDelMostrador => ({
  id,
  nombre: id,
  renglones: [{ productoId: 'caldo', precio, cupo: queda, queda }],
});

const linea = (cambios: Partial<LineaDelCarrito>): LineaDelCarrito => ({
  productoId: 'caldo',
  nombre: 'caldo',
  precioEnCentavos: 3000,
  cantidad: '1',
  descuento: null,
  ...cambios,
});

describe('menú del día en el mostrador', () => {
  const menus = [menu('almuerzo', '25.00', 2), menu('cena', '28.00')];

  it('pone el precio del día, y manda el del menú elegido', () => {
    const [caldo, pan] = productosDelMenu([producto('caldo'), producto('pan', '2.00')], menus, null);
    expect(caldo).toMatchObject({ precio: '25.00', menuId: 'almuerzo' });
    expect(pan).toMatchObject({ precio: '2.00' });
    expect(pan?.menuId).toBeUndefined();
    const soloCena = productosDelMenu([producto('caldo'), producto('pan')], menus, 'cena');
    expect(soloCena).toHaveLength(1);
    expect(soloCena[0]).toMatchObject({ precio: '28.00', menuId: 'cena' });
  });

  it('avisa cuando la línea pasa del cupo', () => {
    expect(avisosDeCupo([linea({ menuId: 'almuerzo', cantidad: '3' })], menus).caldo).toContain('quedan 2');
    expect(avisosDeCupo([linea({ menuId: 'almuerzo', cantidad: '2' })], menus)).toEqual({});
  });

  it('actualiza las líneas cuando el menú cambia o desaparece', () => {
    const lineas = [linea({ menuId: 'almuerzo', precioEnCentavos: 2500 })];
    expect(lineasConElMenuVigente(lineas, [producto('caldo')], menus)).toBe(lineas);
    expect(lineasConElMenuVigente(lineas, [producto('caldo')], [])).toEqual([linea({})]);
    expect(lineasConElMenuVigente([linea({})], [producto('caldo')], menus)[0]).toMatchObject({
      menuId: 'almuerzo',
      precioEnCentavos: 2500,
    });
  });
});

import { describe, expect, it } from 'vitest';
import { MenuInvalido, ProductoFueraDelMenu } from './errores-de-menus.js';
import { cambiaronLosPreciosDelDia, cupoRestante, menuValido, type DatosDeMenu } from './menu-del-dia.js';
import { conElPrecioDelMenu } from './precio-del-menu.js';

const menu = (cambios: Partial<DatosDeMenu> = {}): DatosDeMenu => ({
  fecha: '2026-12-22',
  nombre: ' Almuerzo ',
  activo: true,
  renglones: [{ productoId: 'a', precioDelDia: '25', cupo: 12 }],
  ...cambios,
});

describe('menuValido', () => {
  it('normaliza el nombre y los precios', () => {
    expect(menuValido(menu())).toMatchObject({ nombre: 'Almuerzo', renglones: [{ precioDelDia: '25.00' }] });
  });

  it.each([
    ['sin productos', { renglones: [] }],
    ['sin nombre', { nombre: '  ' }],
    ['precio en cero', { renglones: [{ productoId: 'a', precioDelDia: '0', cupo: null }] }],
    ['cupo negativo', { renglones: [{ productoId: 'a', precioDelDia: null, cupo: -1 }] }],
    [
      'producto repetido',
      {
        renglones: [
          { productoId: 'a', precioDelDia: null, cupo: null },
          { productoId: 'a', precioDelDia: null, cupo: null },
        ],
      },
    ],
  ])('rechaza un menú %s', (_caso, cambios) => {
    expect(() => menuValido(menu(cambios))).toThrow(MenuInvalido);
  });

  it('nota cuando cambió un precio del día', () => {
    const antes = menu().renglones;

    expect(cambiaronLosPreciosDelDia(antes, antes)).toBe(false);
    expect(cambiaronLosPreciosDelDia(antes, [{ productoId: 'a', precioDelDia: null, cupo: 12 }])).toBe(true);
  });

  it('el cupo agotado queda en negativo: avisa, no bloquea', () => {
    expect(cupoRestante(2, 3)).toBe(-1);
    expect(cupoRestante(null, 3)).toBeNull();
  });
});

describe('conElPrecioDelMenu', () => {
  const producto = { id: 'a', nombre: 'Pepián', precioEnCentavos: 3000 };
  const menus = new Map([['m', new Map<string, number | null>([['a', 2500]])]]);

  it('usa el precio del día o, sin él, el del producto', () => {
    expect(conElPrecioDelMenu(producto, 'm', menus).precioEnCentavos).toBe(2500);
    expect(conElPrecioDelMenu(producto, 'm', new Map([['m', new Map([['a', null]])]])).precioEnCentavos).toBe(3000);
    expect(conElPrecioDelMenu(producto, null, menus)).toBe(producto);
  });

  it('rechaza un menú que no ofrece el producto', () => {
    expect(() => conElPrecioDelMenu(producto, 'otro', menus)).toThrow(ProductoFueraDelMenu);
  });
});

import { describe, expect, it } from 'vitest';
import type { Menu } from '../../servicios/menus.api';
import { copiaDeAyer, datosDeMenu, diaAnterior, edicionDeMenu, menuNuevo } from './edicion-de-menu';

const menu = (nombre: string): Menu => ({
  id: `id-${nombre}`,
  fecha: '2026-03-01',
  nombre,
  activo: true,
  renglones: [{ productoId: 'p1', producto: 'Caldo', precio: '30.00', precioDelDia: '25.00', cupo: 12 }],
});

describe('edición del menú del día', () => {
  it('manda solo los renglones con producto y deja nulos el precio y el cupo vacíos', () => {
    const edicion = menuNuevo('2026-03-02');
    edicion.nombre = ' Almuerzo ';
    edicion.renglones = [
      { productoId: 'p1', precioDelDia: '', cupo: '' },
      { productoId: null, precioDelDia: '10', cupo: 3 },
    ];
    expect(datosDeMenu(edicion)).toEqual({
      fecha: '2026-03-02',
      nombre: 'Almuerzo',
      activo: true,
      renglones: [{ productoId: 'p1', precioDelDia: null, cupo: null }],
    });
  });

  it('abre un menú guardado con sus precios y cupos como texto', () => {
    expect(edicionDeMenu(menu('Cena')).renglones).toEqual([{ productoId: 'p1', precioDelDia: '25.00', cupo: '12' }]);
  });

  it('resta un día cruzando el mes y el año', () => {
    expect(diaAnterior('2026-03-01')).toBe('2026-02-28');
    expect(diaAnterior('2027-01-01')).toBe('2026-12-31');
  });

  it('copia solo los menús de ayer que hoy todavía no existen', () => {
    const copia = copiaDeAyer([menu('Almuerzo'), menu('Cena')], [menu('cena ')], '2026-03-02');
    expect(copia).toHaveLength(1);
    expect(copia[0]).toMatchObject({ nombre: 'Almuerzo', fecha: '2026-03-02' });
  });
});

import { describe, expect, it } from 'vitest';
import type { DatosProducto, Producto } from '../../servicios/productos.api';
import {
  agregarComponente,
  ajustarAlTipo,
  datosDeProducto,
  edicionDe,
  llevaArticulo,
  quitarComponente,
} from './edicion-de-producto';

const datos: DatosProducto = {
  nombre: 'Gaseosa 600 ml',
  codigo: 'GAS-600',
  tipo: 'articulo',
  articuloId: 'articulo-1',
  descarga: null,
  precio: '12.50',
  categoriaDeVenta: 'Bebidas',
  conceptoDeIngresoId: null,
  claseFiscal: 'gravada',
  activo: true,
  componentes: [],
  precioAlVender: false,
  fueraDeBodega: false,
};
const producto: Producto = {
  id: 'producto-1',
  ...datos,
  descarga: 'existencia',
  articuloNombre: 'Gaseosa',
  conceptoDeIngresoNombre: null,
  componentes: [],
};

describe('formulario de productos', () => {
  it('lo que se abre para editar se manda igual si no se cambia nada', () => {
    expect(datosDeProducto(edicionDe(producto))).toEqual(datos);
    expect(edicionDe(producto).id).toBe(producto.id);
  });

  it('un registro nuevo empieza sin id y lo que no se llena se manda como null', () => {
    expect(edicionDe()).toMatchObject({ abierta: true, id: null });
    expect(datosDeProducto(edicionDe())).toMatchObject({ codigo: null, categoriaDeVenta: null, articuloId: null });
  });

  it('solo un artículo o un platillo llevan artículo de Inventarios', () => {
    expect(['articulo', 'platillo', 'servicio', 'combo'].map((tipo) => llevaArticulo(tipo as never))).toEqual([
      true,
      true,
      false,
      false,
    ]);
  });

  it('al pasar a servicio se pierden el artículo y la descarga de receta', () => {
    const edicion = { ...edicionDe(producto), tipo: 'platillo' as const, descarga: 'receta' as const };
    edicion.tipo = 'servicio' as never;
    ajustarAlTipo(edicion);
    expect(edicion).toMatchObject({ articuloId: null, descarga: 'existencia', componentes: [] });
  });

  it('un platillo manda su descarga y los demás tipos no', () => {
    const platillo = { ...edicionDe(producto), tipo: 'platillo' as const, descarga: 'receta' as const };
    expect(datosDeProducto(platillo).descarga).toBe('receta');
    expect(datosDeProducto(edicionDe(producto)).descarga).toBeNull();
  });

  it('un combo nuevo empieza con una línea y las líneas sin producto no se mandan', () => {
    const edicion = { ...edicionDe(), tipo: 'combo' as const };
    ajustarAlTipo(edicion);
    expect(edicion.componentes).toHaveLength(1);
    agregarComponente(edicion);
    edicion.componentes[0] = { productoId: 'a', cantidad: '2' };
    expect(datosDeProducto(edicion).componentes).toEqual([{ productoId: 'a', cantidad: '2' }]);
    quitarComponente(edicion, 1);
    expect(edicion.componentes).toHaveLength(1);
  });
});

describe('base legal de la exención', () => {
  const con = (claseFiscal: 'gravada' | 'exenta', escenarioDeExencion?: string) =>
    datosDeProducto({ ...edicionDe(), claseFiscal, escenarioDeExencion });

  it('sin tocarla no se manda; lo gravado la borra y lo exento la manda como número', () => {
    expect(con('exenta')).not.toHaveProperty('escenarioDeExencion');
    expect(con('gravada', '5').escenarioDeExencion).toBeNull();
    expect(con('exenta', '').escenarioDeExencion).toBeNull();
    expect(con('exenta', '5').escenarioDeExencion).toBe(5);
  });
});

import { describe, expect, it } from 'vitest';
import type { Producto } from '../../servicios/productos.api';
import { edicionDe } from './edicion-de-producto';
import {
  descargasDisponibles,
  filtrarProductos,
  tiposDisponibles,
  opcionesDeArticulos,
  opcionesDeComponentes,
} from './opciones-de-producto';

const base = {
  codigo: null,
  articuloId: null,
  articuloNombre: null,
  descarga: 'ninguna' as const,
  precio: '10.00',
  categoriaDeVenta: null,
  conceptoDeIngresoId: null,
  conceptoDeIngresoNombre: null,
  claseFiscal: 'gravada' as const,
  componentes: [],
};
const producto = (id: string, nombre: string, resto: Partial<Producto> = {}): Producto => ({
  ...base,
  id,
  nombre,
  tipo: 'servicio',
  activo: true,
  ...resto,
});

describe('opciones del formulario de productos', () => {
  it('los artículos salen por nombre, sin los inactivos salvo el elegido, y con la opción vacía primero', () => {
    const articulos = [
      { id: '1', codigo: 'B', nombre: 'Zanahoria', unidadBaseNombre: null, activo: true },
      { id: '2', codigo: 'A', nombre: 'Arroz', unidadBaseNombre: null, activo: true },
      { id: '3', codigo: 'C', nombre: 'Brócoli', unidadBaseNombre: null, activo: false },
    ];
    expect(opcionesDeArticulos(articulos, null).map((o) => o.texto)).toEqual([
      'Sin elegir',
      'Arroz (A)',
      'Zanahoria (B)',
    ]);
    expect(opcionesDeArticulos(articulos, '3').map((o) => o.valor)).toEqual([null, '2', '3', '1']);
  });

  it('un combo no ofrece combos ni a sí mismo como componentes', () => {
    const productos = [
      producto('1', 'Café'),
      producto('2', 'Desayuno', { tipo: 'combo' }),
      producto('3', 'Pan'),
      producto('4', 'Mío'),
    ];
    expect(opcionesDeComponentes(productos, '4', null).map((o) => o.valor)).toEqual([null, '1', '3']);
  });
});

describe('filtro de la lista de productos', () => {
  const lista = [
    producto('1', 'Té de manzanilla', { categoriaDeVenta: 'Bebidas' }),
    producto('2', 'Almuerzo', { codigo: 'ALM', tipo: 'platillo' }),
    producto('3', 'Café', { activo: false }),
  ];

  it('busca sin distinguir tildes ni mayúsculas, en nombre, código y categoría', () => {
    const filtro = { texto: 'cafe', tipo: null, soloActivos: false };
    expect(filtrarProductos(lista, filtro).map((p) => p.id)).toEqual(['3']);
    expect(filtrarProductos(lista, { ...filtro, texto: 'bebidas' }).map((p) => p.id)).toEqual(['1']);
    expect(filtrarProductos(lista, { ...filtro, texto: 'alm' }).map((p) => p.id)).toEqual(['2']);
  });

  it('filtra por tipo y por activos, y ordena por nombre', () => {
    const todos = { texto: '', tipo: null, soloActivos: false };
    expect(filtrarProductos(lista, todos).map((p) => p.id)).toEqual(['2', '3', '1']);
    expect(filtrarProductos(lista, { ...todos, soloActivos: true }).map((p) => p.id)).toEqual(['2', '1']);
    expect(filtrarProductos(lista, { ...todos, tipo: 'platillo' }).map((p) => p.id)).toEqual(['2']);
  });

  it('sin control de existencias no se ofrecen artículo ni platillo; con control, no el bien sin existencia', () => {
    expect(Object.keys(tiposDisponibles(false, 'servicio'))).toEqual(['servicio', 'bien_sin_existencia', 'combo']);
    expect(Object.keys(tiposDisponibles(true, 'servicio'))).toEqual(['articulo', 'platillo', 'servicio', 'combo']);
    expect(Object.keys(tiposDisponibles(true, 'bien_sin_existencia'))).toContain('bien_sin_existencia');
  });

  it('sin Inventarios se conserva el tipo que el producto ya tiene al editarlo', () => {
    expect(Object.keys(tiposDisponibles(false, 'articulo'))).toContain('articulo');
  });

  it('la descarga por receta solo se ofrece con producción o si ya estaba elegida', () => {
    expect(Object.keys(descargasDisponibles(false, 'existencia'))).toEqual(['existencia']);
    expect(Object.keys(descargasDisponibles(true, 'existencia'))).toEqual(['existencia', 'receta']);
    expect(Object.keys(descargasDisponibles(false, 'receta'))).toContain('receta');
  });

  it('un producto nuevo empieza con un tipo que no depende de otro módulo', () => {
    expect(edicionDe().tipo).toBe('servicio');
  });
});

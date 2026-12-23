import { describe, expect, it } from 'vitest';
import {
  ArticuloNoEsProducto,
  ArticuloSinLotes,
  CalidadesEnUnidadesDistintas,
  ProductoDeCultivoInvalido,
} from './errores-de-productos.js';
import { validarProductosDeCultivo, type ArticuloDeProducto, type DatosDeProducto } from './productos-de-cultivo.js';

const articulo = (id: string, cambios: Partial<ArticuloDeProducto> = {}): ArticuloDeProducto => ({
  id,
  nombre: `Artículo ${id}`,
  activo: true,
  tipoDeInventario: 'producto_terminado',
  unidadBaseId: 'libra',
  manejaLotes: true,
  ...cambios,
});

const articulos = (...lista: ArticuloDeProducto[]) => new Map(lista.map((a) => [a.id, a]));

const producto = (articuloId: string, cambios: Partial<DatosDeProducto> = {}): DatosDeProducto => ({
  articuloId,
  destinoId: null,
  papel: 'principal',
  precioDeReferencia: '10',
  costosDeVentaEstimados: null,
  cuentaEnProduccion: false,
  mermaNormalPct: null,
  ...cambios,
});

const coproducto = (articuloId: string, cambios: Partial<DatosDeProducto> = {}) =>
  producto(articuloId, { papel: 'coproducto', precioDeReferencia: '2.5', ...cambios });

describe('productos de un cultivo', () => {
  it('acepta una lista vacía', () => {
    expect(validarProductosDeCultivo([], articulos())).toEqual([]);
  });

  it('el principal siempre cuenta en la producción', () => {
    const [principal] = validarProductosDeCultivo([producto('a')], articulos(articulo('a')));

    expect(principal?.cuentaEnProduccion).toBe(true);
  });

  it('con productos hace falta un principal', () => {
    expect(() => validarProductosDeCultivo([coproducto('a')], articulos(articulo('a')))).toThrow(
      ProductoDeCultivoInvalido,
    );
  });

  it('solo hay un principal por destino, pero cada destino puede tener el suyo', () => {
    const lista = [producto('a'), producto('b')];
    const catalogo = articulos(articulo('a'), articulo('b'));
    const enDestinos = [producto('a', { destinoId: 'grano' }), producto('b', { destinoId: 'silo' })];

    expect(() => validarProductosDeCultivo(lista, catalogo)).toThrow(ProductoDeCultivoInvalido);
    expect(validarProductosDeCultivo(enDestinos, catalogo)).toHaveLength(2);
  });

  it('con coproductos, el principal con el que salen necesita su precio de referencia', () => {
    const sinPrecio = [producto('a', { precioDeReferencia: null }), coproducto('b')];
    const deOtroDestino = [
      producto('a', { destinoId: 'silo', precioDeReferencia: null }),
      producto('c', { destinoId: 'grano' }),
      coproducto('b', { destinoId: 'grano' }),
    ];

    expect(() => validarProductosDeCultivo(sinPrecio, articulos(articulo('a'), articulo('b')))).toThrow(
      ProductoDeCultivoInvalido,
    );
    expect(() =>
      validarProductosDeCultivo(deOtroDestino, articulos(articulo('a'), articulo('b'), articulo('c'))),
    ).not.toThrow();
    expect(() =>
      validarProductosDeCultivo([producto('a', { precioDeReferencia: null })], articulos(articulo('a'))),
    ).not.toThrow();
  });

  it('un coproducto o subproducto necesita precio de referencia', () => {
    const sinPrecio = [producto('a'), coproducto('b', { precioDeReferencia: null })];

    expect(() => validarProductosDeCultivo(sinPrecio, articulos(articulo('a'), articulo('b')))).toThrow(
      ProductoDeCultivoInvalido,
    );
  });

  it('el precio debe ser mayor que cero y los porcentajes van en rango', () => {
    const catalogo = articulos(articulo('a'), articulo('b'));

    expect(() =>
      validarProductosDeCultivo([producto('a'), coproducto('b', { precioDeReferencia: '0' })], catalogo),
    ).toThrow(ProductoDeCultivoInvalido);
    expect(() => validarProductosDeCultivo([producto('a', { mermaNormalPct: '91' })], catalogo)).toThrow(
      ProductoDeCultivoInvalido,
    );
    expect(() =>
      validarProductosDeCultivo([producto('a'), coproducto('b', { costosDeVentaEstimados: '101' })], catalogo),
    ).toThrow(ProductoDeCultivoInvalido);
  });

  it('un artículo no se repite en el mismo destino', () => {
    const lista = [producto('a'), coproducto('a')];

    expect(() => validarProductosDeCultivo(lista, articulos(articulo('a')))).toThrow(ProductoDeCultivoInvalido);
  });

  it('los artículos deben ser productos terminados y activos', () => {
    const noTerminado = articulos(articulo('a', { tipoDeInventario: 'materia_prima' }));
    const inactivo = articulos(articulo('a', { activo: false }));

    expect(() => validarProductosDeCultivo([producto('a')], noTerminado)).toThrow(ArticuloNoEsProducto);
    expect(() => validarProductosDeCultivo([producto('a')], inactivo)).toThrow(ArticuloNoEsProducto);
    expect(() => validarProductosDeCultivo([producto('a')], articulos())).toThrow(ProductoDeCultivoInvalido);
  });

  it('un artículo inactivo que el cultivo ya tenía no estorba para corregir los demás', () => {
    const catalogo = articulos(articulo('a', { activo: false }), articulo('b'));
    const lista = [producto('a'), coproducto('b')];

    expect(validarProductosDeCultivo(lista, catalogo, new Set(['a']))).toHaveLength(2);
    expect(() => validarProductosDeCultivo(lista, catalogo, new Set(['b']))).toThrow(ArticuloNoEsProducto);
  });

  it('las calidades que cuentan en la producción comparten unidad base', () => {
    const catalogo = articulos(articulo('a'), articulo('b', { unidadBaseId: 'quintal' }));
    const calidades = [producto('a'), coproducto('b', { cuentaEnProduccion: true })];

    expect(() => validarProductosDeCultivo(calidades, catalogo)).toThrow(CalidadesEnUnidadesDistintas);
  });

  it('un coproducto en otra unidad que no cuenta en la producción no estorba', () => {
    const catalogo = articulos(articulo('a'), articulo('b', { unidadBaseId: 'quintal' }));

    expect(validarProductosDeCultivo([producto('a'), coproducto('b')], catalogo)).toHaveLength(2);
  });

  it('un subproducto no cuenta en la producción', () => {
    const subproducto = coproducto('b', { papel: 'subproducto', cuentaEnProduccion: true });

    expect(() =>
      validarProductosDeCultivo([producto('a'), subproducto], articulos(articulo('a'), articulo('b'))),
    ).toThrow(ProductoDeCultivoInvalido);
  });

  it('el artículo debe manejar lotes', () => {
    const sinLotes = articulos(articulo('a', { manejaLotes: false }));

    expect(() => validarProductosDeCultivo([producto('a')], sinLotes)).toThrow(ArticuloSinLotes);
  });

  it('un producto sin destino suma con los de cada destino', () => {
    const catalogo = articulos(articulo('a'), articulo('b', { unidadBaseId: 'kg' }));
    const lista = [producto('a', { destinoId: 'grano' }), coproducto('b', { cuentaEnProduccion: true })];

    expect(() => validarProductosDeCultivo(lista, catalogo)).toThrow(CalidadesEnUnidadesDistintas);
  });

  it('todo destino con productos necesita su principal', () => {
    const lista = [producto('a', { destinoId: 'grano' }), coproducto('b', { destinoId: 'silo' })];

    expect(() => validarProductosDeCultivo(lista, articulos(articulo('a'), articulo('b')))).toThrow(
      ProductoDeCultivoInvalido,
    );
  });

  it('un principal sin destino cubre los destinos de los demás productos', () => {
    const lista = [producto('a'), coproducto('b', { destinoId: 'silo' })];

    expect(() => validarProductosDeCultivo(lista, articulos(articulo('a'), articulo('b')))).not.toThrow();
  });

  it('un principal sin destino no convive con principales de un destino', () => {
    const catalogo = articulos(articulo('a'), articulo('b'));
    const lista = [producto('a'), producto('b', { destinoId: 'grano' })];

    expect(() => validarProductosDeCultivo(lista, catalogo)).toThrow(ProductoDeCultivoInvalido);
  });
});

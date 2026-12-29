import { describe, expect, it, vi } from 'vitest';
import type { ExistenciasDelMostrador, ProductoDelMostrador } from '../servicios/mostrador.api';
import type { LineaDelCarrito } from './edicion-de-venta';
import { catalogoDe, estadoDeProducto } from './existencias-del-mostrador';
import { ajustarLotes, avisosDeLineas, problemaDeLotes } from './lineas-contra-existencia';
import { opcionesDeLotes } from './lotes-en-pantalla';

vi.mock('@/modulos/core/utilidades/formato', () => ({
  formatearCantidadDeInventario: (valor: string | number, unidad?: string) => `${Number(valor)} ${unidad ?? ''}`.trim(),
  formatearFecha: (valor: string) => valor,
}));

const producto = (id: string, resto: Partial<ProductoDelMostrador> = {}): ProductoDelMostrador => ({
  id,
  nombre: id,
  codigo: null,
  tipo: 'articulo',
  precio: '10.00',
  categoriaDeVenta: null,
  activo: true,
  articuloId: `a-${id}`,
  descarga: 'existencia',
  componentes: [],
  ...resto,
});

const combo = producto('combo', {
  tipo: 'combo',
  articuloId: null,
  descarga: 'ninguna',
  componentes: [{ productoId: 'maiz', cantidad: '2' }],
});
const servicio = producto('corte', { tipo: 'servicio', articuloId: null, descarga: 'ninguna' });
const bien = producto('leña', { tipo: 'bien_sin_existencia', articuloId: null, descarga: 'ninguna' });
const catalogo = catalogoDe([producto('maiz'), producto('queso'), combo, servicio, bien]);

const lote = { id: 'l1', codigo: 'L-1', fechaDeVencimiento: '2027-01-01', disponible: '3.0000' };
const existencias = (cambios: Partial<ExistenciasDelMostrador> = {}): ExistenciasDelMostrador => ({
  cajaId: 'c',
  controlaExistencias: true,
  hoy: '2026-12-22',
  diasDeAviso: 30,
  sinExistencia: 'bloquear',
  problema: null,
  bodega: { id: 'b', nombre: 'Tienda' },
  articulos: [
    { articuloId: 'a-maiz', unidad: 'lb', disponible: '5.0000', manejaLotes: false, lotes: [] },
    { articuloId: 'a-queso', unidad: 'lb', disponible: '3.0000', manejaLotes: true, lotes: [lote] },
  ],
  ...cambios,
});

const deUnLote = (productoId: string, loteId: string, cantidad: string) => ({
  productoId,
  modo: 'de_uno' as const,
  reparto: { [loteId]: cantidad },
  fueraDeLista: false,
});
const linea = (productoId: string, cantidad: string, loteId?: string): LineaDelCarrito => ({
  productoId,
  nombre: productoId,
  precioEnCentavos: 1000,
  cantidad,
  descuento: null,
  ...(loteId ? { lotes: [deUnLote(productoId, loteId, cantidad)] } : {}),
});

const estado = (p: ProductoDelMostrador, e: ExistenciasDelMostrador | null = existencias()) =>
  estadoDeProducto(p, catalogo, { existencias: e });

describe('cómo se ofrece cada producto', () => {
  it('sin control de existencias oculta lo que descarga, también dentro de un combo', () => {
    const apagado = existencias({ controlaExistencias: false });
    expect(estado(producto('maiz'), apagado).oculto).toBe(true);
    expect(estado(combo, apagado).oculto).toBe(true);
    expect(estado(servicio, apagado).oculto).toBe(false);
    expect(estado(bien, apagado).oculto).toBe(false);
  });

  it('con control dice cuánto hay y bloquea el bien sin artículo', () => {
    expect(estado(producto('maiz')).nota).toBe('Hay 5 lb');
    expect(estado(combo).nota).toBe('Alcanza para 2');
    expect(estado(servicio)).toMatchObject({ bloqueo: null, nota: null });
    expect(estado(bien).bloqueo).toContain('vincúlelo');
  });

  it('un combo con cantidades decimales alcanza las veces exactas', () => {
    const poco = producto('mezcla', {
      ...{ tipo: 'combo', articuloId: null, descarga: 'ninguna' },
      componentes: [{ productoId: 'maiz', cantidad: '0.1' }],
    });
    const hay = existencias({
      articulos: [{ articuloId: 'a-maiz', unidad: 'lb', disponible: '0.3000', manejaLotes: false, lotes: [] }],
    });
    const conPoco = estadoDeProducto(poco, catalogoDe([producto('maiz'), poco]), { existencias: hay });

    expect(conPoco.nota).toBe('Alcanza para 3');
  });

  it('dice cuánto está apartado como pérdida por aprobar, haya o no para vender', () => {
    const con = (disponible: string) =>
      existencias({
        articulos: [
          { articuloId: 'a-maiz', unidad: 'lb', disponible, apartado: '2.0000', manejaLotes: false, lotes: [] },
        ],
      });

    expect(estado(producto('maiz'), con('3.0000')).nota).toBe('Hay 3 lb (apartado como pérdida por aprobar: 2 lb)');
    expect(estado(producto('maiz'), con('0.0000')).bloqueo).toBe(
      'Sin existencia (apartado como pérdida por aprobar: 2 lb).',
    );
  });

  it('sin existencia bloquea o deja pendiente según la empresa', () => {
    const vacio = (sinExistencia: 'bloquear' | 'descarga_pendiente') => existencias({ sinExistencia, articulos: [] });
    expect(estado(producto('maiz'), vacio('bloquear')).bloqueo).toBe('Sin existencia.');
    expect(estado(producto('maiz'), vacio('descarga_pendiente')).nota).toContain('por descargar');
  });

  it('explica el problema de la bodega; un combo con lotes se vende', () => {
    expect(estado(producto('maiz'), existencias({ problema: 'caja_sin_bodega' })).bloqueo).toContain('bodega');
    const comboDeQueso = { ...combo, componentes: [{ productoId: 'queso', cantidad: '1' }] };
    expect(estado(comboDeQueso).bloqueo).toBeNull();
  });

  it('lo que se hace al momento se suma sin mirar existencia; sin recetas no se ofrece', () => {
    const split = producto('split', { tipo: 'platillo', descarga: 'receta' });
    const vacias = existencias({ articulos: [] });
    const con = (cambios: ExistenciasDelMostrador, conRecetas: boolean) =>
      estadoDeProducto(split, catalogo, { existencias: cambios, conRecetas });

    expect(con(vacias, true)).toMatchObject({ bloqueo: null, oculto: false, nota: 'Se prepara al momento' });
    expect(con(existencias({ problema: 'caja_sin_bodega' }), true).bloqueo).toContain('bodega');
    expect(con(vacias, false).oculto).toBe(true);
  });

  it('sin datos todavía no oculta ni bloquea: decide el servidor', () => {
    expect(estado(producto('maiz'), null)).toMatchObject({ oculto: false, bloqueo: null });
  });
});

describe('lotes y avisos de la venta', () => {
  it('elige el primer lote y conserva la lista si nada cambia', () => {
    const lineas = ajustarLotes([linea('queso', '1'), linea('maiz', '1')], catalogo, existencias());
    expect(lineas.map((l) => l.lotes?.map((e) => e.reparto) ?? [])).toEqual([[{ l1: '1' }], []]);
    expect(ajustarLotes(lineas, catalogo, existencias())).toBe(lineas);
  });

  it('pide el lote que falta', () => {
    expect(problemaDeLotes([linea('queso', '1')], catalogo, existencias())).toBe('Elija el lote de «queso».');
    expect(problemaDeLotes([linea('queso', '1', 'l1')], catalogo, existencias())).toBeNull();
  });

  it('suma lo que piden el producto y el combo del mismo artículo', () => {
    const avisos = avisosDeLineas([linea('maiz', '2'), linea('combo', '2')], catalogo, existencias());
    expect(avisos.maiz).toContain('No alcanza: hay 5 lb');
    expect(avisos.combo).toBeDefined();
  });

  it('avisa que el lote no alcanza y que quedará pendiente', () => {
    expect(avisosDeLineas([linea('queso', '4', 'l1')], catalogo, existencias()).queso).toContain('El lote L-1 tiene 3');
    const pendiente = existencias({ sinExistencia: 'descarga_pendiente' });
    expect(avisosDeLineas([linea('maiz', '9')], catalogo, pendiente).maiz).toContain('por descargar');
  });

  it('vender más de lo que tiene el lote dice que se vende y queda por descargar, si la empresa no bloquea', () => {
    const pendiente = existencias({ sinExistencia: 'descarga_pendiente' });
    const aviso = avisosDeLineas([linea('queso', '50', 'l1')], catalogo, pendiente).queso;
    expect(aviso).toContain('Puede sacar 50');
    expect(aviso).toContain('la venta quedará por descargar');
  });

  it('muestra los lotes con su existencia y vencimiento', () => {
    expect(opcionesDeLotes([lote], { unidad: 'lb', hoy: '2026-12-22' })).toEqual([
      { valor: 'l1', texto: 'Lote L-1 (hay 3 lb) · vence 2027-01-01', deshabilitada: false },
    ]);
  });
});

describe('al tomarlo como pedido', () => {
  it('la existencia es solo información y lo que no se puede vender sigue bloqueado', () => {
    const sinNada = existencias({ sinExistencia: 'bloquear', articulos: [] });
    const comoVenta = estadoDeProducto(producto('maiz'), catalogo, { existencias: sinNada });
    const comoPedido = estadoDeProducto(producto('maiz'), catalogo, { existencias: sinNada, esPedido: true });
    expect(comoVenta).toMatchObject({ bloqueo: 'Sin existencia.', admitePedido: true });
    expect(comoPedido).toMatchObject({ bloqueo: null, nota: 'Sin existencia.' });
    expect(estadoDeProducto(bien, catalogo, { existencias: sinNada, esPedido: true }).bloqueo).toContain('vincúlelo');
  });
});

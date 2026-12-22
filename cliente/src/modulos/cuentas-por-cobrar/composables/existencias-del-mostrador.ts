/**
 * Lo que el mostrador muestra de la existencia: qué se ofrece, qué no se puede sumar y por qué, y qué avisar en la
 * venta. Solo interpreta lo que el servidor declaró (`sinExistencia`, `problema`, disponibles); la venta la decide él.
 */
import { formatearCantidadDeInventario, formatearFecha } from '@/modulos/core/utilidades/formato';
import type {
  ArticuloDelMostrador,
  ExistenciasDelMostrador,
  LoteDelMostrador,
  ProductoDelMostrador,
} from '../servicios/mostrador.api';
import type { LineaDelCarrito } from './edicion-de-venta';

export interface EstadoDeProducto {
  /** No se ofrece: la empresa no controla existencias y el producto las descarga. */
  oculto: boolean;
  /** Se ve, pero no se puede sumar: qué hacer para venderlo. */
  bloqueo: string | null;
  nota: string | null;
  alerta: boolean;
}

export type Catalogo = ReadonlyMap<string, ProductoDelMostrador>;

export interface Requisito {
  articuloId: string;
  /** Cuánto del artículo lleva cada unidad vendida. */
  porUnidad: number;
}

const LIBRE: EstadoDeProducto = { oculto: false, bloqueo: null, nota: null, alerta: false };
const bloqueado = (bloqueo: string): EstadoDeProducto => ({ ...LIBRE, bloqueo, alerta: true });

export const catalogoDe = (productos: readonly ProductoDelMostrador[]): Catalogo =>
  new Map(productos.map((producto) => [producto.id, producto]));

/** El producto y, si es combo, sus componentes. */
function partesDe(producto: ProductoDelMostrador, catalogo: Catalogo) {
  const componentes = producto.componentes.flatMap(({ productoId, cantidad }) => {
    const parte = catalogo.get(productoId);
    return parte ? [{ producto: parte, porUnidad: Number(cantidad) }] : [];
  });
  return [{ producto, porUnidad: 1 }, ...componentes];
}

/** Los artículos que salen de la bodega al vender una unidad. */
export const requisitosDe = (producto: ProductoDelMostrador, catalogo: Catalogo): Requisito[] =>
  partesDe(producto, catalogo).flatMap(({ producto: parte, porUnidad }) =>
    parte.descarga === 'existencia' && parte.articuloId ? [{ articuloId: parte.articuloId, porUnidad }] : [],
  );

const articuloDe = (existencias: ExistenciasDelMostrador, articuloId: string): ArticuloDelMostrador | null =>
  existencias.articulos.find((articulo) => articulo.articuloId === articuloId) ?? null;

const hayDe = (existencias: ExistenciasDelMostrador, articuloId: string): number =>
  Number(articuloDe(existencias, articuloId)?.disponible ?? 0);

const PROBLEMAS = {
  caja_sin_bodega: 'La caja no tiene bodega.',
  usuario_sin_bodega_de_la_caja: 'No tiene acceso a la bodega de la caja.',
};

function bloqueoPorLotes(
  producto: ProductoDelMostrador,
  requisitos: Requisito[],
  existencias: ExistenciasDelMostrador,
): string | null {
  const conLotes = requisitos.map((r) => articuloDe(existencias, r.articuloId)).filter((a) => a?.manejaLotes);
  if (conLotes.length === 0) return null;
  if (producto.tipo === 'combo') return 'Lleva artículos con lotes: véndalos por separado, no en combo.';
  return conLotes[0]!.lotes.length === 0 ? 'No hay lotes con existencia.' : null;
}

/** «12 lb disponibles», o para un combo cuántos combos alcanzan. */
function estadoPorExistencia(
  producto: ProductoDelMostrador,
  requisitos: Requisito[],
  existencias: ExistenciasDelMostrador,
): EstadoDeProducto {
  const alcanza = Math.min(...requisitos.map((r) => hayDe(existencias, r.articuloId) / r.porUnidad));
  if (alcanza <= 0 || (producto.tipo === 'combo' && alcanza < 1)) {
    if (existencias.sinExistencia === 'bloquear') return bloqueado('Sin existencia.');
    return { ...LIBRE, nota: 'Sin existencia: quedará por descargar', alerta: true };
  }
  if (producto.tipo === 'combo') return { ...LIBRE, nota: `Alcanza para ${Math.floor(alcanza)}` };
  const unidad = articuloDe(existencias, requisitos[0]!.articuloId)?.unidad;
  return { ...LIBRE, nota: `Hay ${formatearCantidadDeInventario(alcanza, unidad)}` };
}

function estadoConControl(
  producto: ProductoDelMostrador,
  catalogo: Catalogo,
  existencias: ExistenciasDelMostrador,
): EstadoDeProducto {
  const partes = partesDe(producto, catalogo).map((parte) => parte.producto);
  if (partes.some((parte) => parte.tipo === 'bien_sin_existencia')) {
    return bloqueado('Vincúlelo a un artículo en Productos para venderlo.');
  }
  if (partes.some((parte) => parte.descarga === 'receta')) return bloqueado('Todavía no se puede vender por receta.');
  const requisitos = requisitosDe(producto, catalogo);
  if (requisitos.length === 0) return LIBRE;
  if (existencias.problema) return bloqueado(PROBLEMAS[existencias.problema]);
  const porLotes = bloqueoPorLotes(producto, requisitos, existencias);
  return porLotes ? bloqueado(porLotes) : estadoPorExistencia(producto, requisitos, existencias);
}

/** Cómo se ofrece un producto; sin datos de existencia todavía, se ofrece tal cual y el servidor decide. */
export function estadoDeProducto(
  producto: ProductoDelMostrador,
  catalogo: Catalogo,
  existencias: ExistenciasDelMostrador | null,
): EstadoDeProducto {
  if (!existencias) return LIBRE;
  if (existencias.controlaExistencias) return estadoConControl(producto, catalogo, existencias);
  const descarga = partesDe(producto, catalogo).some((parte) => parte.producto.descarga !== 'ninguna');
  return descarga ? { ...LIBRE, oculto: true } : LIBRE;
}

/** Los lotes entre los que elegir en la línea de este producto; `null` si no lleva lote. */
export function lotesDeProducto(
  productoId: string,
  catalogo: Catalogo,
  existencias: ExistenciasDelMostrador | null,
): LoteDelMostrador[] | null {
  const producto = catalogo.get(productoId);
  if (!producto?.articuloId || producto.descarga !== 'existencia' || !existencias) return null;
  const articulo = articuloDe(existencias, producto.articuloId);
  return articulo?.manejaLotes ? articulo.lotes : null;
}

/** El lote elegido se conserva si sigue ahí; si no, el primero que vence. Devuelve la misma lista si no cambia nada. */
export function ajustarLotes(
  lineas: LineaDelCarrito[],
  catalogo: Catalogo,
  existencias: ExistenciasDelMostrador | null,
): LineaDelCarrito[] {
  if (!existencias) return lineas;
  let cambio = false;
  const ajustadas = lineas.map((linea) => {
    const lotes = lotesDeProducto(linea.productoId, catalogo, existencias);
    const elegido = lotes?.find((lote) => lote.id === linea.loteId) ?? lotes?.[0];
    const loteId = elegido?.id ?? null;
    if (loteId === (linea.loteId ?? null)) return linea;
    cambio = true;
    return { ...linea, loteId };
  });
  return cambio ? ajustadas : lineas;
}

/** Qué falta elegir antes de cobrar; `null` si no falta nada. */
export function problemaDeLotes(
  lineas: readonly LineaDelCarrito[],
  catalogo: Catalogo,
  existencias: ExistenciasDelMostrador | null,
): string | null {
  const sinLote = lineas.find((l) => !l.loteId && lotesDeProducto(l.productoId, catalogo, existencias));
  return sinLote ? `Elija el lote de «${sinLote.nombre}».` : null;
}

/** Cuánto pide toda la venta de cada artículo: un producto y un combo pueden sacar del mismo. */
function pedidoPorArticulo(lineas: readonly LineaDelCarrito[], catalogo: Catalogo): Map<string, number> {
  const pedido = new Map<string, number>();
  for (const linea of lineas) {
    const producto = catalogo.get(linea.productoId);
    for (const { articuloId, porUnidad } of producto ? requisitosDe(producto, catalogo) : []) {
      pedido.set(articuloId, (pedido.get(articuloId) ?? 0) + Number(linea.cantidad || 0) * porUnidad);
    }
  }
  return pedido;
}

function avisoDeLote(linea: LineaDelCarrito, lotes: LoteDelMostrador[], unidad: string): string | null {
  const lote = lotes.find((candidato) => candidato.id === linea.loteId);
  if (!lote || Number(linea.cantidad) <= Number(lote.disponible)) return null;
  const hay = formatearCantidadDeInventario(lote.disponible, unidad);
  return `El lote elegido tiene ${hay}. Baje la cantidad o elija otro lote.`;
}

function avisoDeFalta(existencias: ExistenciasDelMostrador, articuloId: string): string {
  const hay = formatearCantidadDeInventario(
    hayDe(existencias, articuloId),
    articuloDe(existencias, articuloId)?.unidad,
  );
  return existencias.sinExistencia === 'bloquear'
    ? `No alcanza: hay ${hay}. La venta se rechazará si no baja la cantidad.`
    : `Solo hay ${hay}: este artículo quedará por descargar.`;
}

/** Lo que conviene advertir en cada línea de la venta, por producto. */
export function avisosDeLineas(
  lineas: readonly LineaDelCarrito[],
  catalogo: Catalogo,
  existencias: ExistenciasDelMostrador | null,
): Record<string, string> {
  if (!existencias?.controlaExistencias || existencias.problema) return {};
  const pedido = pedidoPorArticulo(lineas, catalogo);
  const avisos: Record<string, string> = {};
  for (const linea of lineas) {
    const producto = catalogo.get(linea.productoId);
    const requisitos = producto ? requisitosDe(producto, catalogo) : [];
    const lotes = lotesDeProducto(linea.productoId, catalogo, existencias);
    const falta = requisitos.find((r) => (pedido.get(r.articuloId) ?? 0) > hayDe(existencias, r.articuloId));
    const deLote = lotes && avisoDeLote(linea, lotes, articuloDe(existencias, requisitos[0]!.articuloId)!.unidad);
    const aviso = deLote || (falta ? avisoDeFalta(existencias, falta.articuloId) : null);
    if (aviso) avisos[linea.productoId] = aviso;
  }
  return avisos;
}

/** «L-001 · 5 lb · vence 01/02/2027»; se conservan en el orden del servidor: primero el que vence antes. */
export function opcionesDeLotes(lotes: readonly LoteDelMostrador[], unidad: string) {
  return lotes.map((lote) => {
    const vence = lote.fechaDeVencimiento ? ` · vence ${formatearFecha(lote.fechaDeVencimiento)}` : '';
    return {
      valor: lote.id,
      texto: `${lote.codigo} · ${formatearCantidadDeInventario(lote.disponible, unidad)}${vence}`,
    };
  });
}

export interface DetalleDeLinea {
  lotes: { valor: string; texto: string }[] | null;
  aviso: string | null;
}

/** Por producto, lo que la línea de la venta muestra: los lotes a elegir y el aviso de existencia. */
export function detallesDeLineas(
  lineas: readonly LineaDelCarrito[],
  catalogo: Catalogo,
  existencias: ExistenciasDelMostrador | null,
): Record<string, DetalleDeLinea> {
  const avisos = avisosDeLineas(lineas, catalogo, existencias);
  return Object.fromEntries(
    lineas.map(({ productoId }) => {
      const lotes = lotesDeProducto(productoId, catalogo, existencias);
      const articuloId = catalogo.get(productoId)?.articuloId ?? '';
      const unidad = (existencias && articuloDe(existencias, articuloId)?.unidad) || '';
      return [productoId, { lotes: lotes && opcionesDeLotes(lotes, unidad), aviso: avisos[productoId] ?? null }];
    }),
  );
}

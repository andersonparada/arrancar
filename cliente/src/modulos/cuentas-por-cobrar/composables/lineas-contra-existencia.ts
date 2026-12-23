/** Lo de cada línea de la venta frente a la existencia: su lote, sus avisos y lo que falta elegir antes de cobrar. */
import { formatearCantidadDeInventario, formatearFecha } from '@/modulos/core/utilidades/formato';
import type { ExistenciasDelMostrador, LoteDelMostrador } from '../servicios/mostrador.api';
import type { LineaDelCarrito } from './edicion-de-venta';
import { articuloDe, hayDe, requisitosDe, type Catalogo } from './existencias-del-mostrador';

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

/** Contra qué se revisa cada línea. */
interface Contexto {
  catalogo: Catalogo;
  existencias: ExistenciasDelMostrador;
  pedido: ReadonlyMap<string, number>;
}

/** Lo que se advierte de una línea: el lote elegido manda sobre el total del artículo. */
function avisoDeLinea(linea: LineaDelCarrito, { catalogo, existencias, pedido }: Contexto): string | null {
  const producto = catalogo.get(linea.productoId);
  const requisitos = producto ? requisitosDe(producto, catalogo) : [];
  const lotes = lotesDeProducto(linea.productoId, catalogo, existencias);
  const deLote = lotes && avisoDeLote(linea, lotes, articuloDe(existencias, requisitos[0]!.articuloId)!.unidad);
  if (deLote) return deLote;
  const falta = requisitos.find((r) => (pedido.get(r.articuloId) ?? 0) > hayDe(existencias, r.articuloId));
  return falta ? avisoDeFalta(existencias, falta.articuloId) : null;
}

/** Lo que conviene advertir en cada línea de la venta, por producto. */
export function avisosDeLineas(
  lineas: readonly LineaDelCarrito[],
  catalogo: Catalogo,
  existencias: ExistenciasDelMostrador | null,
): Record<string, string> {
  if (!existencias?.controlaExistencias || existencias.problema) return {};
  const contexto = { catalogo, existencias, pedido: pedidoPorArticulo(lineas, catalogo) };
  return Object.fromEntries(
    lineas.flatMap((linea) => {
      const aviso = avisoDeLinea(linea, contexto);
      return aviso ? [[linea.productoId, aviso]] : [];
    }),
  );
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

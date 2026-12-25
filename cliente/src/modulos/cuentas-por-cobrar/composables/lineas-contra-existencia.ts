/** Lo de cada línea de la venta frente a la existencia: su lote, sus avisos y lo que falta elegir antes de cobrar. */
import { formatearCantidadDeInventario, formatearFecha } from '@/modulos/core/utilidades/formato';
import type { ExistenciasDelMostrador, LoteDelMostrador } from '../servicios/mostrador.api';
import type { LineaDelCarrito } from './edicion-de-venta';
import { articuloDe, hayDe, requisitosDe, type Catalogo } from './existencias-del-mostrador';
import {
  avisoPorVencer,
  estaVencido,
  lotesVigentes,
  SOLO_QUEDA_VENCIDO,
  VENCIDO_CON_AUTORIZACION,
} from './lotes-vencidos';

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

const autorizaVencidos = (existencias: ExistenciasDelMostrador | null): boolean =>
  existencias?.loteVencido === 'autorizar';

/** El lote que queda en la línea: el elegido si se puede, o el primero sin vencer. */
function loteDeLaLinea(
  elegidoId: string | null | undefined,
  lotes: LoteDelMostrador[],
  existencias: ExistenciasDelMostrador,
): string | null {
  const vigentes = lotesVigentes(lotes, existencias.hoy);
  const elegibles = autorizaVencidos(existencias) ? lotes : vigentes;
  return (elegibles.find((lote) => lote.id === elegidoId) ?? vigentes[0])?.id ?? null;
}

/**
 * El lote elegido se conserva si sigue ahí y no venció; si no, el primero sin vencer (el que vence antes; los sin fecha
 * van al final). Un vencido solo se conserva si la persona lo eligió y la empresa deja autorizarlo; nunca se propone. Devuelve la misma lista si no cambia nada.
 */
export function ajustarLotes(
  lineas: LineaDelCarrito[],
  catalogo: Catalogo,
  existencias: ExistenciasDelMostrador | null,
): LineaDelCarrito[] {
  if (!existencias) return lineas;
  let cambio = false;
  const ajustadas = lineas.map((linea) => {
    const lotes = lotesDeProducto(linea.productoId, catalogo, existencias) ?? [];
    const loteId = loteDeLaLinea(linea.loteId, lotes, existencias);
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
  if (!sinLote) return null;
  const lotes = lotesDeProducto(sinLote.productoId, catalogo, existencias)!;
  const soloVencidos = lotes.length > 0 && lotesVigentes(lotes, existencias!.hoy).length === 0;
  if (soloVencidos && !autorizaVencidos(existencias)) {
    return `«${sinLote.nombre}»: ${SOLO_QUEDA_VENCIDO}`;
  }
  return `Elija el lote de «${sinLote.nombre}».`;
}

/** Cuánto pide toda la venta de cada artículo: un producto y un combo pueden sacar del mismo. */
function pedidoPorArticulo(lineas: readonly LineaDelCarrito[], catalogo: Catalogo): Map<string, number> {
  const pedido = new Map<string, number>();
  for (const linea of lineas) {
    const producto = catalogo.get(linea.productoId);
    for (const { articuloId, porUnidad } of producto ? requisitosDe(producto, catalogo) : []) {
      const suma = (pedido.get(articuloId) ?? 0) + Number(linea.cantidad || 0) * porUnidad;
      // Cuatro decimales, como el inventario: 0.1 × 3 no es «más que 0.3».
      pedido.set(articuloId, Math.round(suma * 10_000) / 10_000);
    }
  }
  return pedido;
}

function avisoDeLote(
  linea: LineaDelCarrito,
  lotes: LoteDelMostrador[],
  { unidad, bloquea }: { unidad: string; bloquea: boolean },
): string | null {
  const lote = lotes.find((candidato) => candidato.id === linea.loteId);
  if (!lote || Number(linea.cantidad) <= Number(lote.disponible)) return null;
  const hay = formatearCantidadDeInventario(lote.disponible, unidad);
  if (bloquea) return `El lote elegido tiene ${hay}. Baje la cantidad o elija otro lote.`;
  const pedido = formatearCantidadDeInventario(linea.cantidad, unidad);
  return `El lote tiene ${hay}. Puede vender ${pedido}: la venta quedará por descargar hasta que corrija el lote o la existencia.`;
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

/** Lo del lote que impide vender la línea: solo queda vencido, o el elegido no alcanza. */
function problemaDelLote(
  linea: LineaDelCarrito,
  lotes: LoteDelMostrador[],
  { unidad, hoy, autoriza, bloquea }: { unidad: string; hoy: string; autoriza: boolean; bloquea: boolean },
): string | null {
  if (!autoriza && lotes.length > 0 && lotesVigentes(lotes, hoy).length === 0) return SOLO_QUEDA_VENCIDO;
  return avisoDeLote(linea, lotes, { unidad, bloquea });
}

/** El problema del lote elegido en la línea de un producto que lleva lotes. */
function avisoDelLoteDeLinea(
  linea: LineaDelCarrito,
  requisitos: ReturnType<typeof requisitosDe>,
  { catalogo, existencias }: Contexto,
): string | null {
  const lotes = lotesDeProducto(linea.productoId, catalogo, existencias);
  if (!lotes) return null;
  const { unidad } = articuloDe(existencias, requisitos[0]!.articuloId)!;
  const autoriza = autorizaVencidos(existencias);
  const bloquea = existencias.sinExistencia === 'bloquear';
  return problemaDelLote(linea, lotes, { unidad, hoy: existencias.hoy, autoriza, bloquea });
}

/** Sin problema de lote: lo que falta del total del artículo, o que el lote está por vencer. */
function avisoDeExistencia(
  requisitos: ReturnType<typeof requisitosDe>,
  elegido: LoteDelMostrador | undefined,
  { existencias, pedido }: Contexto,
): string | null {
  // Lo vencido no cuenta como disponible: con un vencido elegido no se compara contra el total.
  if (elegido && estaVencido(elegido, existencias.hoy)) return VENCIDO_CON_AUTORIZACION;
  const falta = requisitos.find((r) => (pedido.get(r.articuloId) ?? 0) > hayDe(existencias, r.articuloId));
  if (falta) return avisoDeFalta(existencias, falta.articuloId);
  return elegido ? avisoPorVencer(elegido, existencias) : null;
}

/** Lo que se advierte de una línea: el lote elegido manda sobre el total del artículo. */
function avisoDeLinea(linea: LineaDelCarrito, contexto: Contexto): string | null {
  const { catalogo, existencias } = contexto;
  const producto = catalogo.get(linea.productoId);
  const requisitos = producto ? requisitosDe(producto, catalogo) : [];
  const deLote = avisoDelLoteDeLinea(linea, requisitos, contexto);
  if (deLote) return deLote;
  const lotes = lotesDeProducto(linea.productoId, catalogo, existencias);
  return avisoDeExistencia(
    requisitos,
    lotes?.find((lote) => lote.id === linea.loteId),
    contexto,
  );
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

/**
 * «L-001 · 5 lb · vence 01/02/2027», en el orden del servidor: primero el que vence antes. El vencido se ve apagado y no
 * se puede elegir, salvo que la empresa deje sacarlo con autorización.
 */
export function opcionesDeLotes(
  lotes: readonly LoteDelMostrador[],
  { unidad, hoy, autoriza = false }: { unidad: string; hoy: string; autoriza?: boolean },
) {
  return lotes.map((lote) => {
    const vencido = estaVencido(lote, hoy);
    const fecha = lote.fechaDeVencimiento ? formatearFecha(lote.fechaDeVencimiento) : null;
    const vence = fecha ? ` · ${vencido ? 'Vencido el' : 'vence'} ${fecha}` : '';
    return {
      valor: lote.id,
      texto: `${lote.codigo} · ${formatearCantidadDeInventario(lote.disponible, unidad)}${vence}`,
      deshabilitada: vencido && !autoriza,
    };
  });
}

export interface DetalleDeLinea {
  lotes: ReturnType<typeof opcionesDeLotes> | null;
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
      const autoriza = autorizaVencidos(existencias);
      const opciones = lotes && opcionesDeLotes(lotes, { unidad, hoy: existencias!.hoy, autoriza });
      return [productoId, { lotes: opciones, aviso: avisos[productoId] ?? null }];
    }),
  );
}

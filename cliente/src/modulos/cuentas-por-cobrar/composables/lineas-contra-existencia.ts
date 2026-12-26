/** Lo de cada línea de la venta frente a la existencia: su lote, sus avisos y lo que falta elegir antes de cobrar. */
import { formatearCantidadDeInventario } from '@/modulos/core/utilidades/formato';
import type { ExistenciasDelMostrador } from '../servicios/mostrador.api';
import { cantidadEnDiezmilesimas, type LineaDelCarrito } from './edicion-de-venta';
import {
  ajustarParte,
  apartar,
  faltaEnLotes,
  lotesElegidos,
  problemaDeParte,
  reglasDe,
  type ParteConLote,
} from './lotes-de-la-linea';
import { articuloDe, hayDe, requisitosDe, type Catalogo } from './existencias-del-mostrador';
import { avisoPorVencer, estaVencido, VENCIDO_CON_AUTORIZACION } from './lotes-vencidos';

/** Lo de la línea (o de los componentes de su combo) que sale de artículos con lotes. */
export function partesDeLinea(
  { productoId, cantidad, nombre }: Pick<LineaDelCarrito, 'productoId' | 'cantidad' | 'nombre'>,
  catalogo: Catalogo,
  existencias: ExistenciasDelMostrador | null,
): ParteConLote[] {
  const producto = catalogo.get(productoId);
  if (!producto || !existencias) return [];
  const pedida = cantidadEnDiezmilesimas(cantidad) ?? 0;
  return requisitosDe(producto, catalogo).flatMap((requisito) => {
    const articulo = articuloDe(existencias, requisito.articuloId);
    if (!articulo?.manejaLotes) return [];
    return [
      {
        productoId: requisito.productoId,
        nombre: requisito.productoId === productoId ? nombre : catalogo.get(requisito.productoId)!.nombre,
        unidad: articulo.unidad,
        cantidad: Math.round(pedida * requisito.porUnidad),
        lotes: articulo.lotes,
      },
    ];
  });
}

export const eleccionDe = (linea: LineaDelCarrito, productoId: string) =>
  linea.lotes?.find((eleccion) => eleccion.productoId === productoId);

/**
 * Propone o conserva los lotes de cada línea; lo que una línea toma no se le propone a la siguiente. Devuelve la misma
 * lista si no cambia nada.
 */
export function ajustarLotes(
  lineas: LineaDelCarrito[],
  catalogo: Catalogo,
  existencias: ExistenciasDelMostrador | null,
): LineaDelCarrito[] {
  if (!existencias) return lineas;
  const reglas = reglasDe(existencias);
  const usado = new Map<string, number>();
  let cambio = false;
  const ajustadas = lineas.map((linea) => {
    const lotes = partesDeLinea(linea, catalogo, existencias).map((parte) => {
      const eleccion = ajustarParte(parte, reglas, { previa: eleccionDe(linea, parte.productoId), usado });
      apartar(usado, eleccion);
      return eleccion;
    });
    if (JSON.stringify(lotes) === JSON.stringify(linea.lotes ?? [])) return linea;
    cambio = true;
    return { ...linea, lotes };
  });
  return cambio ? ajustadas : lineas;
}

/** Qué falta elegir o repartir antes de cobrar; `null` si no falta nada. */
export function problemaDeLotes(
  lineas: readonly LineaDelCarrito[],
  catalogo: Catalogo,
  existencias: ExistenciasDelMostrador | null,
): string | null {
  if (!existencias) return null;
  const reglas = reglasDe(existencias);
  for (const linea of lineas) {
    for (const parte of partesDeLinea(linea, catalogo, existencias)) {
      const problema = problemaDeParte(parte, eleccionDe(linea, parte.productoId), reglas);
      if (problema) return problema;
    }
  }
  return null;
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

/** Sin problema de lote: lo vencido elegido, lo que falta del total del artículo, o que un lote está por vencer. */
function avisoDeExistencia(linea: LineaDelCarrito, partes: ParteConLote[], contexto: Contexto): string | null {
  const { catalogo, existencias, pedido } = contexto;
  const elegidos = partes.flatMap((parte) => {
    const eleccion = eleccionDe(linea, parte.productoId);
    return eleccion ? lotesElegidos(parte, eleccion) : [];
  });
  // Lo vencido no cuenta como disponible: con un vencido elegido no se compara contra el total.
  if (elegidos.some((lote) => estaVencido(lote, existencias.hoy))) return VENCIDO_CON_AUTORIZACION;
  const producto = catalogo.get(linea.productoId);
  const requisitos = producto ? requisitosDe(producto, catalogo) : [];
  const falta = requisitos.find((r) => (pedido.get(r.articuloId) ?? 0) > hayDe(existencias, r.articuloId));
  if (falta) return avisoDeFalta(existencias, falta.articuloId);
  return elegidos.flatMap((lote) => avisoPorVencer(lote, existencias) ?? [])[0] ?? null;
}

/** Lo que se advierte de una línea: el lote elegido manda sobre el total del artículo. */
function avisoDeLinea(linea: LineaDelCarrito, contexto: Contexto): string | null {
  const { catalogo, existencias } = contexto;
  const partes = partesDeLinea(linea, catalogo, existencias);
  const reglas = reglasDe(existencias);
  for (const parte of partes) {
    const falta = faltaEnLotes(parte, eleccionDe(linea, parte.productoId), reglas);
    if (falta) return falta;
  }
  return avisoDeExistencia(linea, partes, contexto);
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

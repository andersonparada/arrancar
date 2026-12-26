/** Lo que la venta muestra de los lotes de cada línea: qué hay, qué sale de cada uno y qué avisar. */
import { formatearCantidadDeInventario, formatearFecha } from '@/modulos/core/utilidades/formato';
import type { ExistenciasDelMostrador, LoteDelMostrador } from '../servicios/mostrador.api';
import type { LineaDelCarrito } from './edicion-de-venta';
import type { Catalogo } from './existencias-del-mostrador';
import { avisosDeLineas, eleccionDe, partesDeLinea } from './lineas-contra-existencia';
import {
  permiteFueraDeLista,
  reglasDe,
  type EleccionDeLotes,
  type ModoDeLotes,
  type ParteConLote,
  type ReglasDeLotes,
} from './lotes-de-la-linea';
import { estaVencido } from './lotes-vencidos';
import { tomasDe } from './por-descargar/reparto-de-lotes';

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

export interface LoteEnPantalla {
  id: string;
  /** «L-001 · 5 lb · vence 01/02/2027». */
  texto: string;
  escrito: string;
  bloqueado: boolean;
}

export interface ParteEnPantalla {
  productoId: string;
  nombre: string;
  /** Lo que sale de cada lote elegido, para leerlo de un vistazo. */
  resumen: string[];
  lotes: LoteEnPantalla[];
  modo: ModoDeLotes;
  fueraDeLista: boolean;
  permiteFuera: boolean;
}

export interface DetalleDeLinea {
  partes: ParteEnPantalla[];
  aviso: string | null;
}

/** Una parte tal como se muestra: sus lotes, lo que sale de cada uno y si cabe decir que el lote no está. */
export function parteEnPantalla(
  parte: ParteConLote,
  eleccion: EleccionDeLotes,
  reglas: ReglasDeLotes,
): ParteEnPantalla {
  const opciones = opcionesDeLotes(parte.lotes, { unidad: parte.unidad, ...reglas });
  const tomas = new Map(tomasDe(eleccion.reparto).map((toma) => [toma.loteId, toma.cantidad]));
  return {
    productoId: parte.productoId,
    nombre: parte.nombre,
    resumen: opciones.flatMap(({ valor, texto }) => {
      const cantidad = tomas.get(valor);
      return cantidad ? [`${formatearCantidadDeInventario(cantidad, parte.unidad)} del lote ${texto}`] : [];
    }),
    lotes: opciones.map(({ valor, texto, deshabilitada }) => ({
      ...{ id: valor, texto, bloqueado: deshabilitada },
      escrito: eleccion.reparto[valor] ?? '',
    })),
    modo: eleccion.modo,
    fueraDeLista: eleccion.fueraDeLista,
    permiteFuera: permiteFueraDeLista(parte, reglas),
  };
}

/** Lo que cada línea muestra, en su orden: el mismo producto puede ir en dos renglones de una factura. */
export function detallesPorLinea(
  lineas: readonly LineaDelCarrito[],
  catalogo: Catalogo,
  existencias: ExistenciasDelMostrador | null,
): DetalleDeLinea[] {
  const avisos = avisosDeLineas(lineas, catalogo, existencias);
  return lineas.map((linea) => {
    const partes = partesDeLinea(linea, catalogo, existencias).flatMap((parte) => {
      const eleccion = eleccionDe(linea, parte.productoId);
      return eleccion ? [parteEnPantalla(parte, eleccion, reglasDe(existencias!))] : [];
    });
    return { partes, aviso: avisos[linea.productoId] ?? null };
  });
}

/** Por producto: en el carrito cada uno va una sola vez. */
export function detallesDeLineas(
  lineas: readonly LineaDelCarrito[],
  catalogo: Catalogo,
  existencias: ExistenciasDelMostrador | null,
): Record<string, DetalleDeLinea> {
  const detalles = detallesPorLinea(lineas, catalogo, existencias);
  return Object.fromEntries(lineas.map((linea, i) => [linea.productoId, detalles[i]!]));
}

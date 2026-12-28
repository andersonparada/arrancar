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
import { estaVencido, lotesVigentes } from './lotes-vencidos';
import { tomasDe } from './por-descargar/reparto-de-lotes';

/** En un pedido los lotes no se guardan: se dice en vez de ofrecerlos. */
export const LOTES_AL_ENTREGAR = 'Los lotes se eligen al entregar.';

/**
 * «Lote L-001 (hay 5 lb) · vence 01/02/2027», en el orden del servidor. El vencido se ve apagado y no se puede elegir,
 * salvo que la empresa deje sacarlo con autorización.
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
      texto: `Lote ${lote.codigo} (hay ${formatearCantidadDeInventario(lote.disponible, unidad)})${vence}`,
      deshabilitada: vencido && !autoriza,
    };
  });
}

export interface LoteEnPantalla {
  id: string;
  /** «Lote L-001 (hay 5 lb) · vence 01/02/2027». */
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
  /** Con Cultivos y dos o más lotes que se pueden sacar, conviene confirmar la siembra. */
  revisarSiembra: boolean;
}

export interface DetalleDeLinea {
  partes: ParteEnPantalla[];
  aviso: string | null;
  /** La línea lleva lotes, pero es un pedido y todavía no se eligen. */
  lotesAlEntregar?: boolean;
  /** Para escribir el precio: la unidad en que se vende y si el precio lleva el IVA. */
  unidad?: string;
  conIva?: boolean;
}

/** En un pedido no se ofrecen los lotes ni se avisa de ellos: nada de eso se manda. */
export function detallesDePedido(detalles: Record<string, DetalleDeLinea>): Record<string, DetalleDeLinea> {
  return Object.fromEntries(
    Object.entries(detalles).map(([id, detalle]) => [
      id,
      detalle.partes.length > 0
        ? { partes: [], aviso: null, lotesAlEntregar: true, unidad: detalle.unidad, conIva: detalle.conIva }
        : detalle,
    ]),
  );
}

const hayVariasSiembras = ({ lotes }: ParteConLote, { hoy, autoriza, conCultivos }: ReglasDeLotes): boolean =>
  !!conCultivos && (autoriza ? lotes : lotesVigentes(lotes, hoy)).length > 1;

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
      return cantidad ? [`${formatearCantidadDeInventario(cantidad, parte.unidad)} del l${texto.slice(1)}`] : [];
    }),
    lotes: opciones.map(({ valor, texto, deshabilitada }) => ({
      ...{ id: valor, texto, bloqueado: deshabilitada },
      escrito: eleccion.reparto[valor] ?? '',
    })),
    modo: eleccion.modo,
    fueraDeLista: eleccion.fueraDeLista,
    permiteFuera: permiteFueraDeLista(parte, reglas),
    revisarSiembra: !eleccion.fueraDeLista && hayVariasSiembras(parte, reglas),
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

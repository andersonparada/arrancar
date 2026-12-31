/**
 * La bandeja «Por descargar» sin Vue: qué líneas se pueden mandar, cuáles piden autorización por lote vencido y cómo se
 * resume el resultado. El servidor revisa todo de nuevo, línea por línea.
 */
import { formatearCantidadDeInventario } from '@/modulos/core/utilidades/formato';
import type {
  IngredientePorDescargar,
  LineaPorDescargar,
  PedidoDeLinea,
  ResultadoDeLinea,
} from '../../servicios/por-descargar.api';
import { problemaDelReparto, tomasDe, type Reparto } from './reparto-de-lotes';

/** El máximo de líneas que el servidor admite por envío. */
export const MAXIMO_POR_ENVIO = 200;

const PROBLEMAS = {
  caja_sin_bodega: 'La caja no tiene bodega: la asigna quien administra la cuenta, en Cajas.',
  usuario_sin_bodega_de_la_caja: 'No tiene acceso a la bodega de la caja: pida que se la asignen en Inventarios.',
};

/** Por qué la línea no se puede mandar; `null` si se puede. */
export function impedimento(linea: LineaPorDescargar, reparto: Reparto): string | null {
  if (linea.problema) return PROBLEMAS[linea.problema];
  // De lo hecho al momento salen ingredientes: sus lotes los propone el servidor.
  if (!linea.manejaLotes || linea.ingredientes) return null;
  return linea.lotes.length === 0 ? 'No hay lotes con existencia.' : problemaDelReparto(linea, reparto);
}

/** Si hoy alcanza para sacarla; es solo una señal: una compra posterior a la venta no la cubre. */
export const alcanzaHoy = (linea: LineaPorDescargar): boolean =>
  linea.ingredientes ? linea.ingredientes.every(alcanza) : alcanza(linea);

const alcanza = ({ disponible, cantidad }: { disponible: string | null; cantidad: string }): boolean =>
  disponible !== null && Number(disponible) >= Number(cantidad);

/** «Falta Helado de vainilla: lleva 3.33 oz y hay 0 oz». */
export function textoDelIngrediente(ingrediente: IngredientePorDescargar): string {
  const unidad = ingrediente.unidad ?? undefined;
  const lleva = formatearCantidadDeInventario(ingrediente.cantidad, unidad);
  if (ingrediente.disponible === null) return `${ingrediente.nombre}: lleva ${lleva}`;
  const hay = `hay ${formatearCantidadDeInventario(ingrediente.disponible, unidad)}`;
  return alcanza(ingrediente)
    ? `${ingrediente.nombre}: lleva ${lleva}, ${hay}`
    : `Falta ${ingrediente.nombre}: lleva ${lleva} y ${hay}`;
}

export const ingredienteQueFalta = (ingrediente: IngredientePorDescargar): boolean =>
  ingrediente.disponible !== null && !alcanza(ingrediente);

export const textoDeExistencia = (linea: LineaPorDescargar): string =>
  linea.disponible === null
    ? 'Sin datos de existencia'
    : `Hay ${formatearCantidadDeInventario(linea.disponible, linea.unidad ?? undefined)} hoy`;

export const lineasPorEnvio = <T>(lineas: readonly T[], maximo = MAXIMO_POR_ENVIO): T[][] =>
  Array.from({ length: Math.ceil(lineas.length / maximo) }, (_, i) => lineas.slice(i * maximo, (i + 1) * maximo));

export const pedidoDe = (linea: LineaPorDescargar, reparto: Reparto): PedidoDeLinea => ({
  lineaId: linea.lineaId,
  lotes: linea.manejaLotes ? tomasDe(reparto) : [],
  autorizacionDeLoteVencidoId: null,
  motivoDeLoteVencido: null,
  motivoDeLoteVencidoTexto: null,
});

const contar = (cantidad: number, una: string, varias: string) => `${cantidad} ${cantidad === 1 ? una : varias}`;

export const resumenDeEnvio = (cantidad: number, vencidas: number): string => {
  const base = `Se descargará del inventario ${contar(cantidad, 'línea', 'líneas')}, cada una con la fecha de su venta o entrega.`;
  if (vencidas === 0) return base;
  return `${base} ${contar(vencidas, 'lleva un lote vencido y pedirá', 'llevan lotes vencidos y pedirán')} la autorización de otra persona.`;
};

export function resumenDeResultados(resultados: readonly ResultadoDeLinea[]) {
  const descargadas = resultados.filter((r) => r.descargada).length;
  const fallidas = resultados.length - descargadas;
  const hechas = contar(descargadas, 'línea descargada', 'líneas descargadas');
  return {
    texto:
      fallidas === 0
        ? `${hechas}.`
        : `${hechas}; ${contar(fallidas, 'quedó', 'quedaron')} pendiente${fallidas === 1 ? '' : 's'}: revise el motivo en cada una.`,
    conFallas: fallidas > 0,
  };
}

export const errorDeCada = (resultados: readonly ResultadoDeLinea[]): Record<string, string> =>
  Object.fromEntries(resultados.flatMap((r) => (r.descargada ? [] : [[r.lineaId, r.mensaje ?? 'No se descargó.']])));

/** Tras cambiar un ingrediente: solo se ofrece descargar si de todo hay. */
export const avisoDelCambio = (linea: LineaPorDescargar | undefined): string =>
  !linea || alcanzaHoy(linea)
    ? 'Ingrediente cambiado. Ya puede descargar la línea.'
    : 'Ingrediente cambiado, pero todavía falta existencia: revise la línea.';

import type { PropuestaDeLote } from '../../servicios/lotes.api';
import { esCantidad, esPositiva, sinCeros } from '../cantidades';
import type { EdicionDeLote } from './edicion-de-lote';

export interface PedidoDePropuesta {
  recetaId: string;
  fecha: string;
  /** Sin ella, para lo que alcanza la receta. */
  preparada: string | undefined;
}

/** Qué pedirle al servidor; `null` si no hay nada que pedir (falta la receta o la cantidad está a medias). */
export function pedidoDe(edicion: EdicionDeLote, actual: PropuestaDeLote | null): PedidoDePropuesta | null {
  const { recetaId, fecha, preparada } = edicion;
  if (!recetaId || !fecha) return null;
  if (actual?.recetaId !== recetaId) return { recetaId, fecha, preparada: undefined };
  return esCantidad(preparada) && esPositiva(preparada) ? { recetaId, fecha, preparada } : null;
}

export const llaveDe = ({ recetaId, fecha, preparada }: PedidoDePropuesta): string =>
  `${recetaId}|${fecha}|${preparada ?? ''}`;

/** La llave con que quedará la respuesta: con la cantidad que se llena en la casilla. */
export const llaveDeLaRespuesta = (pedido: PedidoDePropuesta, respuesta: PropuestaDeLote): string =>
  llaveDe({ ...pedido, preparada: pedido.preparada ?? sinCeros(respuesta.preparada) });

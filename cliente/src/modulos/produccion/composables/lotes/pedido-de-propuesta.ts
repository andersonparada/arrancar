import type { PropuestaDeLote } from '../../servicios/lotes.api';
import { esCantidad, esPositiva, sinCeros } from '../cantidades';
import { paraCuantos } from './cambios-de-varios';
import type { EdicionDeLote } from './edicion-de-lote';

export interface PedidoDePropuesta {
  recetaId: string;
  fecha: string;
  /** Sin ella, para lo que alcanza la receta. */
  preparada: string | undefined;
  /** De qué bodega salen los ingredientes: con varios productos dice cuánto hay de la materia prima. */
  bodega?: string | undefined;
}

const escrita = (preparada: string): boolean => esCantidad(preparada) && esPositiva(preparada);

/** La misma receta a la vista: se pide solo si la cantidad sirve (con varios productos, también vacía). */
function deLaMisma(edicion: EdicionDeLote, actual: PropuestaDeLote, pedido: PedidoDePropuesta) {
  const { preparada } = edicion;
  if (actual.rinde !== 'varios') {
    const { bodega: _, ...sinBodega } = pedido;
    return escrita(preparada) ? { ...sinBodega, preparada } : null;
  }
  if (escrita(preparada)) return { ...pedido, preparada: paraCuantos(edicion, actual) };
  // Lo usado empieza vacío y aun así se puede cambiar de fecha o de bodega.
  return preparada === '' ? pedido : null;
}

/** Qué pedirle al servidor; `null` si no hay nada que pedir (falta la receta o la cantidad está a medias). */
export function pedidoDe(edicion: EdicionDeLote, actual: PropuestaDeLote | null): PedidoDePropuesta | null {
  const { recetaId, fecha } = edicion;
  if (!recetaId || !fecha) return null;
  const pedido = { recetaId, fecha, preparada: undefined, bodega: edicion.bodegaDeInsumosId ?? undefined };
  return actual?.recetaId === recetaId ? deLaMisma(edicion, actual, pedido) : pedido;
}

export const llaveDe = ({ recetaId, fecha, preparada, bodega }: PedidoDePropuesta): string =>
  `${recetaId}|${fecha}|${preparada ?? ''}|${bodega ?? ''}`;

/** La llave con que quedará la respuesta: con la cantidad que se llena en la casilla. */
export function llaveDeLaRespuesta(pedido: PedidoDePropuesta, respuesta: PropuestaDeLote): string {
  if (respuesta.rinde === 'varios') return llaveDe(pedido);
  const { bodega: _, ...sinBodega } = pedido;
  return llaveDe({ ...sinBodega, preparada: pedido.preparada ?? sinCeros(respuesta.preparada) });
}

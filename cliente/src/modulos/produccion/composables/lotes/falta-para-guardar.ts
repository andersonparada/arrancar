import type { PropuestaDeLote } from '../../servicios/lotes.api';
import { esCantidad, esMayor, esPositiva } from '../cantidades';
import type { EdicionDeLote, FilaDeLote } from './edicion-de-lote';

/** El primer problema: qué campo y cómo se corrige. */
export interface Falta {
  campo: string;
  mensaje: string;
}

export const falta = (campo: string, mensaje: string): Falta => ({ campo, mensaje });

/** Cada revisión: el campo, cuándo falla y cómo se corrige. Gana la primera que falle. */
export type Revision = [campo: string, falla: boolean, mensaje: string];

export function primera(revisiones: Revision[]): Falta | null {
  const mala = revisiones.find(([, falla]) => falla);
  return mala ? falta(mala[0], mala[2]) : null;
}

/** Escrito pero no sirve: se dice cómo escribirlo. */
export const faltaDeCantidad = (escrito: string, vacio: string): string =>
  escrito.trim() === '' ? vacio : 'Escriba un número mayor que cero, con punto para los decimales (por ejemplo, 1.5).';

function faltaDeLaTanda(e: EdicionDeLote): Falta | null {
  const sinPreparada = !esCantidad(e.preparada) || !esPositiva(e.preparada);
  const entra = !e.sePerdioTodo;
  return primera([
    ['preparada', sinPreparada, faltaDeCantidad(e.preparada, 'Escriba para cuántos preparó.')],
    ['producida', entra && !esCantidad(e.producida), 'Escriba cuántos salieron buenos.'],
    ['danada', entra && e.danada !== '' && !esCantidad(e.danada), 'Escriba cuántos se dañaron.'],
    ['causaDelDanado', entra && esPositiva(e.danada) && !e.causaDelDanado, 'Elija por qué se dañó el producto.'],
  ]);
}

export function faltaDeLaFila(fila: FilaDeLote, sePerdioTodo: boolean): Falta | null {
  const campo = `fila-${fila.renglonId}`;
  const cantidad = fila.cantidad || '0';
  const perdida = sePerdioTodo ? cantidad : fila.perdida || '0';
  return primera([
    [campo, !esCantidad(cantidad) || !esCantidad(perdida), `Revise la cantidad de «${fila.nombre}».`],
    [campo, esMayor(perdida, cantidad), `En «${fila.nombre}» no se puede perder más de lo que sacó.`],
    [campo, esPositiva(perdida) && !fila.causa, `Elija por qué se perdió «${fila.nombre}».`],
  ]);
}

/** Con varios productos el vencimiento va en cada uno. */
export function faltaDeLosDatos(e: EdicionDeLote, propuesta: PropuestaDeLote): Falta | null {
  const entra = !e.sePerdioTodo;
  return primera([
    ['fecha', !e.fecha, 'Elija la fecha.'],
    ['bodegaDeInsumosId', !e.bodegaDeInsumosId, 'Elija de qué bodega salen los ingredientes.'],
    ['bodegaDeProductoId', !e.bodegaDeProductoId, 'Elija a qué bodega entra lo hecho.'],
    ['codigoDeLote', entra && propuesta.pideCodigoDeLote && !e.codigoDeLote.trim(), 'Escriba el código del lote.'],
    [
      'venceEl',
      entra && propuesta.rinde !== 'varios' && propuesta.llevaVencimiento && !e.venceEl,
      'Elija cuándo vence.',
    ],
  ]);
}

export function faltaParaGuardar(edicion: EdicionDeLote, propuesta: PropuestaDeLote | null): Falta | null {
  if (!edicion.recetaId || !propuesta) return falta('recetaId', 'Elija qué preparó.');
  const deFilas = edicion.filas.map((fila) => faltaDeLaFila(fila, edicion.sePerdioTodo)).find(Boolean);
  return faltaDeLaTanda(edicion) ?? deFilas ?? faltaDeLosDatos(edicion, propuesta);
}

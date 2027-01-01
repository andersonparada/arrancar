import type { ParaAnotar, PropuestaDeLote } from '../../servicios/lotes.api';
import { esPositiva, sinCeros } from '../cantidades';
import type { EdicionDeLote } from './edicion-de-lote';
import { unidadSegun } from '@/modulos/core/utilidades/unidades';

/** Lo que va a pasar al guardar, en una frase. */
export function resumenDeLote(edicion: EdicionDeLote, propuesta: PropuestaDeLote, opciones: ParaAnotar): string {
  const bodega = (id: string | null) => opciones.bodegas.find((b) => b.id === id)?.nombre;
  const salen = `Salen los ingredientes de «${bodega(edicion.bodegaDeInsumosId) ?? '—'}»`;
  if (edicion.sePerdioTodo) return `${salen} como perdidos; no entra nada.`;
  if (!esPositiva(edicion.producida || '0')) return `${salen}.`;
  const entra = `${sinCeros(edicion.producida)} ${unidadSegun(edicion.producida, propuesta.unidadNombre)}`;
  return `${salen}; entran ${entra} a «${bodega(edicion.bodegaDeProductoId) ?? '—'}».`;
}

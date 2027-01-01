import type { OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import { formatearCantidadDeInventario } from '@/modulos/core/utilidades/formato';
import type { Lote } from '../../servicios/articulos.api';
import { lotesPorVencimiento, textoDeLote } from '../documentos/opciones-de-renglon';
import type { TipoDeLinea } from './edicion-de-ajuste';

export interface DatosDeLotesDelAjuste {
  lotes: Lote[];
  /** Lo que hay de cada lote en la bodega del ajuste; `null` si no se sabe (sin bodega o sin permiso). */
  cantidades: ReadonlyMap<string, string> | null;
  tipo: TipoDeLinea;
  elegido: string | null;
  unidad: string;
  hoy: string;
}

function textoConExistencia(lote: Lote, { cantidades, unidad, hoy }: DatosDeLotesDelAjuste): string {
  if (!cantidades) return textoDeLote(lote, hoy);
  const hay = cantidades.get(lote.id);
  const cuanto = hay ? `hay ${formatearCantidadDeInventario(hay, unidad)}` : 'sin existencia';
  return `${textoDeLote(lote, hoy)} · ${cuanto}`;
}

/**
 * Los lotes de una línea del ajuste, con lo que queda de cada uno. Lo que falta solo puede faltar de un lote con
 * existencia (más el ya elegido); lo que sobra puede ser de cualquiera. Los vencidos se ofrecen: así se dan de baja.
 */
export function opcionesDeLotesDelAjuste(datos: DatosDeLotesDelAjuste): OpcionDeRegistro[] {
  const { lotes, cantidades, tipo, elegido } = datos;
  const sirve = (lote: Lote) => tipo !== 'faltante' || !cantidades || cantidades.has(lote.id) || lote.id === elegido;
  const opciones = lotesPorVencimiento(lotes)
    .filter(sirve)
    .map((lote) => ({ valor: lote.id as string | null, texto: textoConExistencia(lote, datos) }));
  const inicial = lotes.length && !opciones.length ? 'No hay lotes con existencia en la bodega' : 'Elija el lote';
  return [{ valor: null, texto: inicial }, ...opciones];
}

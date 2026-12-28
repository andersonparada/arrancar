import { textoONulo } from '@/modulos/core/utilidades/edicion';
import type { LineaDeConteo } from '../../servicios/conteos.api';
import { cabezasEscritas } from '../cabezas/lotes-por-cabezas';

/** Las líneas de un lote que no cuadraron en un conteo cerrado. */
export const diferenciasDeLotes = (lineas: readonly LineaDeConteo[]): LineaDeConteo[] =>
  lineas.filter((linea) => linea.loteId && !!linea.diferencia);

/** Las cabezas de la diferencia que aún no se han anotado. */
export const cabezasPorAnotar = (linea: LineaDeConteo | null): number =>
  linea?.porAnotar ?? Math.abs(linea?.diferencia ?? 0);

/** Lo que ya se anotó de la diferencia, dicho junto a ella; vacío si aún no se anotó nada. */
export function textoDeLoAnotado(linea: LineaDeConteo): string {
  const quedan = cabezasPorAnotar(linea);
  if (quedan === 0) return 'ya anotado';
  return quedan < Math.abs(linea.diferencia ?? 0) ? `quedan ${quedan} por anotar` : '';
}

export interface EdicionDeDiferencia {
  linea: LineaDeConteo | null;
  cabezas: string;
  /** Solo en lo que falta. */
  tipo: 'extravio' | 'robo';
  detalle: string;
}

export const diferenciaNueva = (linea: LineaDeConteo | null = null): EdicionDeDiferencia => ({
  linea,
  cabezas: linea ? String(cabezasPorAnotar(linea)) : '',
  tipo: 'extravio',
  detalle: '',
});

export const esFaltante = (edicion: EdicionDeDiferencia): boolean => (edicion.linea?.diferencia ?? 0) < 0;

export function erroresDeDiferencia(edicion: EdicionDeDiferencia): Record<string, string> {
  const errores: Record<string, string> = {};
  const maximo = cabezasPorAnotar(edicion.linea);
  const cabezas = cabezasEscritas(edicion.cabezas);
  if (!cabezas || cabezas > maximo) errores.cabezas = `Escriba de 1 a ${maximo} cabezas.`;
  if (esFaltante(edicion) && !edicion.detalle.trim()) errores.detalleDeCausa = 'Escriba qué pasó.';
  return errores;
}

const delLote = (edicion: EdicionDeDiferencia) => ({
  loteId: edicion.linea?.loteId ?? '',
  categoria: edicion.linea?.categoria ?? '',
  cabezas: cabezasEscritas(edicion.cabezas) ?? 0,
});

export const datosDelFaltanteDeLote = (edicion: EdicionDeDiferencia) => ({
  ...delLote(edicion),
  tipo: edicion.tipo,
  detalleDeCausa: textoONulo(edicion.detalle),
  observaciones: null,
});

export const datosDelSobrante = (edicion: EdicionDeDiferencia) => ({
  ...delLote(edicion),
  detalle: textoONulo(edicion.detalle),
});

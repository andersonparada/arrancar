import {
  AVISO_DE_EMBARGO_POR_REVISAR,
  TRATAMIENTO_DE_AVISOS_DE_DESCUENTOS,
  type TratamientoDelAviso,
} from '../../dominio/calculo/avisos-de-descuentos-por-rotulo.js';
import { esNaturalezaDeEmbargo } from '../../dominio/naturalezas.js';
import type { AvisoDeReciboDto, LineaDeReciboDto, ReciboDto } from './recibo.dto.js';
import type { VistaDeMontos } from './planilla.dto.js';

/** El concepto que lleva toda línea de embargo cuando no se puede decir de qué clase es (no es un concepto real). */
export const CONCEPTO_GENERICO_DE_EMBARGO = '';

/** El código y el nombre con que sale un embargo sin detalle: el rótulo legal (CT art. 102). */
export const CODIGO_GENERICO_DE_EMBARGO = 'EMB_JUDICIAL';
export const NOMBRE_GENERICO_DE_EMBARGO = 'Embargo judicial';

/** Quién puede ver el detalle de los embargos (`planilla.embargos.ver`). Si la vista no lo dice, no lo ve. */
export const puedeVerEmbargos = (vista: Pick<VistaDeMontos, 'verEmbargos'>): boolean => vista.verEmbargos === true;

function lineaGenerica<L extends LineaDeReciboDto>(linea: L): L {
  if (!esNaturalezaDeEmbargo(linea.naturaleza)) return linea;
  return {
    ...linea,
    nombreDelConcepto: NOMBRE_GENERICO_DE_EMBARGO,
    conceptoId: CONCEPTO_GENERICO_DE_EMBARGO,
    codigo: CODIGO_GENERICO_DE_EMBARGO,
    naturaleza: 'embargo_judicial',
    descuentoProgramadoId: null,
    expedienteDelEmbargo: null,
    repartoPorFuente: null,
  };
}

/** Lo que no es un aviso de descuentos sale como está. */
const tratamientoDe = (codigo: string): TratamientoDelAviso =>
  (TRATAMIENTO_DE_AVISOS_DE_DESCUENTOS as Partial<Record<string, TratamientoDelAviso>>)[codigo] ?? 'igual';

function avisoGenerico(aviso: AvisoDeReciboDto): AvisoDeReciboDto {
  const tratamiento = tratamientoDe(aviso.codigo);
  if (tratamiento === 'por_revisar') return { codigo: AVISO_DE_EMBARGO_POR_REVISAR, detalle: null };
  return tratamiento === 'sin_detalle' ? { codigo: aviso.codigo, detalle: null } : aviso;
}

/** Sin el detalle, dos avisos del mismo código dicen lo mismo: el neutro y los de cada orden salen una sola vez por recibo. */
function avisosGenericos(avisos: readonly AvisoDeReciboDto[]): AvisoDeReciboDto[] {
  const dichos = new Set<string>();
  return avisos.flatMap((original) => {
    const aviso = avisoGenerico(original);
    if (tratamientoDe(original.codigo) === 'igual') return [aviso];
    if (dichos.has(aviso.codigo)) return [];
    dichos.add(aviso.codigo);
    return [aviso];
  });
}

/**
 * La regla única del rótulo del embargo (P-14 d, §31.3): todo embargo, de alimentos o común, sale como «Embargo judicial»,
 * sin su concepto, su descuento, ni el detalle o el código de los avisos que dirían su clase. La usan el recibo de la API, el PDF, el Excel del reporte y
 * las demás salidas de quien no ve embargos. No cambia el recibo guardado: solo cómo se muestra.
 */
export function conEmbargosGenericos<R extends { lineas: LineaDeReciboDto[]; avisos: AvisoDeReciboDto[] }>(
  recibo: R,
): R {
  return { ...recibo, lineas: recibo.lineas.map(lineaGenerica), avisos: avisosGenericos(recibo.avisos) };
}

/** Los recibos como los ve quien los pide: con el detalle de los embargos solo si tiene `planilla.embargos.ver`. */
export function recibosParaQuienMira<R extends Pick<ReciboDto, 'lineas' | 'avisos'>>(
  recibos: R[],
  mostrarDetalle: boolean,
): R[] {
  return mostrarDetalle ? recibos : recibos.map((recibo) => conEmbargosGenericos(recibo));
}

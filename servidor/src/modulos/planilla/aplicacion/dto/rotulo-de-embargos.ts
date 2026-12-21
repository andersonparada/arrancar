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
  const conNombre = 'nombreDelConcepto' in linea ? { nombreDelConcepto: NOMBRE_GENERICO_DE_EMBARGO } : {};
  return {
    ...linea,
    ...conNombre,
    conceptoId: CONCEPTO_GENERICO_DE_EMBARGO,
    codigo: CODIGO_GENERICO_DE_EMBARGO,
    naturaleza: 'embargo_judicial',
    descuentoProgramadoId: null,
    repartoPorFuente: null,
  };
}

const avisoGenerico = (aviso: AvisoDeReciboDto): AvisoDeReciboDto =>
  aviso.codigo.includes('embargo') ? { ...aviso, detalle: null } : aviso;

/**
 * La regla única del rótulo del embargo (P-14 d, §31.3): todo embargo, de alimentos o común, sale como «Embargo judicial»,
 * sin su concepto, su descuento ni el detalle de sus avisos. La usan el recibo de la API, el PDF, el Excel del reporte y
 * las demás salidas de quien no ve embargos. No cambia el recibo guardado: solo cómo se muestra.
 */
export function conEmbargosGenericos<R extends { lineas: LineaDeReciboDto[]; avisos: AvisoDeReciboDto[] }>(
  recibo: R,
): R {
  return { ...recibo, lineas: recibo.lineas.map(lineaGenerica), avisos: recibo.avisos.map(avisoGenerico) };
}

/** Los recibos como los ve quien los pide: con el detalle de los embargos solo si tiene `planilla.embargos.ver`. */
export function recibosParaQuienMira<R extends Pick<ReciboDto, 'lineas' | 'avisos'>>(
  recibos: R[],
  mostrarDetalle: boolean,
): R[] {
  return mostrarDetalle ? recibos : recibos.map((recibo) => conEmbargosGenericos(recibo));
}

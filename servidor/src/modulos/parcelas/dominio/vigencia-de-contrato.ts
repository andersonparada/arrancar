import { sumarMeses } from './aviso-de-inscripcion.js';
import type { EstadoDeContrato } from './datos-de-contrato.js';

/** Los días de antelación con que un contrato cuenta como «por vencer» en el reporte. */
export const DIAS_PARA_VENCER = 90;

/** Lo del contrato que decide si rige en una fecha. */
export interface ContratoParaVigencia {
  estado: EstadoDeContrato;
  fechaDeInicio: string;
  fechaDeFin: string | null;
  /** Con prórroga, la fecha de fin no cierra el contrato: sigue rigiendo mientras esté vigente. */
  prorrogaAutomatica: boolean;
  fechaDeTerminacion: string | null;
}

/** El último día en que el contrato rigió (nulo si no tiene fin o se prorroga solo): la terminación anticipada manda sobre el fin pactado. */
export function ultimoDiaDelContrato(contrato: ContratoParaVigencia): string | null {
  if (contrato.estado === 'terminado' && contrato.fechaDeTerminacion) return contrato.fechaDeTerminacion;
  return contrato.prorrogaAutomatica ? null : contrato.fechaDeFin;
}

/** Un contrato anulado nunca rigió; los demás rigen entre su inicio y su último día, ambos incluidos. */
export function contratoVigenteEn(contrato: ContratoParaVigencia, fecha: string): boolean {
  if (contrato.estado === 'anulado') return false;
  const ultimo = ultimoDiaDelContrato(contrato);
  return contrato.fechaDeInicio <= fecha && (ultimo === null || ultimo >= fecha);
}

/** Si el contrato rigió algún día entre `desde` y `hasta`, ambos incluidos, aunque ya haya vencido o terminado. */
export function contratoRigioEntre(contrato: ContratoParaVigencia, entrada: { desde: string; hasta: string }): boolean {
  if (contrato.estado === 'anulado') return false;
  const ultimo = ultimoDiaDelContrato(contrato);
  return contrato.fechaDeInicio <= entrada.hasta && (ultimo === null || ultimo >= entrada.desde);
}

/** Si el contrato sigue su curso, no se prorroga solo y su último día cae dentro de los próximos `DIAS_PARA_VENCER` días. */
export function venceProntoEn(contrato: ContratoParaVigencia, fecha: string): boolean {
  if (contrato.estado !== 'vigente' || contrato.fechaDeFin === null || contrato.prorrogaAutomatica) return false;
  const limite = new Date(`${fecha}T00:00:00Z`);
  limite.setUTCDate(limite.getUTCDate() + DIAS_PARA_VENCER);
  return contrato.fechaDeFin >= fecha && contrato.fechaDeFin <= limite.toISOString().slice(0, 10);
}

/** Los meses completos entre dos fechas (el avalúo y hoy): 0 si la segunda es anterior o no completa el mes. */
export function mesesCompletosEntre(desde: string, hasta: string): number {
  let meses = 0;
  while (sumarMeses(desde, meses + 1) <= hasta) meses += 1;
  return meses;
}

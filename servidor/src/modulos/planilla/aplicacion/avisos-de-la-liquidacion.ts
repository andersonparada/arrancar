import { PRESTACIONES_DE_FINIQUITO, type ComputoDeFiniquito } from '../dominio/calculo/finiquito/tipos.js';
import { terminoPasadoElPlazoPactado } from '../dominio/plazo-del-contrato.js';
import type { AvisoDeRecibo } from '../dominio/calculo/salida.js';
import type { PoliticaDeFiniquito, RelacionPorLiquidar } from './puertos/puertos-de-finiquito.js';

const aviso = (codigo: string): AvisoDeRecibo => ({ codigo, detalle: null });

/** Lo de una relación terminada que decide si queda algo por pagar fuera del sistema (también lo lee la contingencia, §34). */
export type DatosDeTerminacion = Pick<
  RelacionPorLiquidar,
  | 'causaDeFin'
  | 'tipoDeContrato'
  | 'modalidadDelPlazo'
  | 'fechaDeFinEstimada'
  | 'posibleContratoIndefinido'
  | 'fechaDeFin'
  | 'esMadre'
>;

/** Se tiene por indefinido (CT art. 26): por la naturaleza de la labor, por las novedades tras el plazo o por terminar pasada la fecha pactada. */
const esPosibleIndefinido = (relacion: DatosDeTerminacion): boolean =>
  relacion.posibleContratoIndefinido || terminoPasadoElPlazoPactado(relacion, relacion.fechaDeFin);

/**
 * ¿Queda una indemnización por pagar fuera del sistema (fase 2)? Un despido injustificado de un contrato indefinido o que
 * se tiene por indefinido (CT arts. 26 y 78), el despido indirecto (art. 79; con cualquier contrato, daños y perjuicios del art. 84), el fin de plazo de un contrato que se tiene por indefinido, o la terminación
 * del patrono antes del plazo o de la conclusión de la obra (art. 84).
 */
export function debeIndemnizacion(relacion: DatosDeTerminacion): boolean {
  const posibleIndefinido = esPosibleIndefinido(relacion);
  const comoIndefinido = relacion.tipoDeContrato === 'indefinido' || posibleIndefinido;
  const injustificado = relacion.causaDeFin === 'despido_injustificado';
  const indirecto = relacion.causaDeFin === 'despido_indirecto';
  const vencePlazoComoIndefinido = relacion.causaDeFin === 'fin_de_plazo_u_obra' && posibleIndefinido;
  return (
    ((injustificado || indirecto) && comoIndefinido) ||
    vencePlazoComoIndefinido ||
    terminoAntesDelPlazo(relacion) ||
    indirecto
  );
}

/**
 * El patrono despidió sin justa causa un contrato a plazo fijo o para obra determinada (CT art. 84): si la causa no fuera
 * esa sería `fin_de_plazo_u_obra`, así que la terminación es anticipada sin comparar fechas (cosecha, obra o plazo).
 */
export function terminoAntesDelPlazo(relacion: DatosDeTerminacion): boolean {
  return relacion.causaDeFin === 'despido_injustificado' && relacion.tipoDeContrato !== 'indefinido';
}

/** Con modalidad `fecha`, la fecha de fin pactada para mostrar el detalle del aviso del art. 84. */
const detalleDelPlazo = (relacion: DatosDeTerminacion): string | null =>
  relacion.modalidadDelPlazo === 'fecha' && relacion.fechaDeFinEstimada !== null
    ? `Fecha de fin pactada: ${relacion.fechaDeFinEstimada}`
    : null;

/**
 * Los avisos de la relación y de lo que la empresa dejó fuera del documento (sin cifras): lo que el finiquito no calcula
 * y debe saber quien lo firma (indemnización, prestación post mortem) y lo que quedó pendiente de otras relaciones.
 */
export function avisosDeLaRelacion(relacion: RelacionPorLiquidar, politica: PoliticaDeFiniquito): AvisoDeRecibo[] {
  const avisos = avisosDeLaTerminacion(relacion);
  if (relacion.relacionAnteriorSinFiniquito) avisos.push(aviso('relacion_anterior_sin_finiquito'));
  if (PRESTACIONES_DE_FINIQUITO.some((prestacion) => !politica.prestaciones.includes(prestacion))) {
    avisos.push(aviso('prestaciones_fuera_de_este_documento'));
  }
  return avisos;
}

/**
 * Los avisos de cómo terminó la relación, sin cifras: la única fuente de la constancia y de la contingencia. Un despido
 * injustificado de un contrato a plazo lleva `indemnizacion_fuera_del_sistema` y `terminacion_antes_del_plazo`.
 */
export function avisosDeLaTerminacion(relacion: DatosDeTerminacion): AvisoDeRecibo[] {
  const avisos: AvisoDeRecibo[] = [];
  if (debeIndemnizacion(relacion)) avisos.push(aviso('indemnizacion_fuera_del_sistema'));
  if (terminoAntesDelPlazo(relacion))
    avisos.push({ codigo: 'terminacion_antes_del_plazo', detalle: detalleDelPlazo(relacion) });
  if (terminoPasadoElPlazoPactado(relacion, relacion.fechaDeFin)) avisos.push(aviso('posible_contrato_indefinido'));
  if (relacion.causaDeFin === 'fallecimiento') avisos.push(aviso('prestacion_post_mortem_fuera_del_sistema'));
  if (relacion.esMadre) avisos.push(aviso('terminacion_con_posible_inamovilidad'));
  return avisos;
}

/**
 * Las vacaciones compensadas están gravadas con el ISR (Decreto 10-2012, artículo por cotejar con el contador): si la
 * persona tiene el concepto ISR y se le pagan, el finiquito no calcula esa retención y el patrono, agente de retención,
 * responde solidariamente. Aviso sin cifras para que el contador la revise.
 */
export function avisosDelIsrDelFiniquito(
  relacion: RelacionPorLiquidar,
  computos: readonly ComputoDeFiniquito[],
): AvisoDeRecibo[] {
  const conVacaciones = computos.some(({ prestacion, monto }) => prestacion === 'vacaciones' && monto > 0);
  return relacion.conceptoIsrEnLaCondicion && conVacaciones ? [aviso('isr_de_finiquito_por_revisar')] : [];
}

/**
 * Una condición de la relación paga Aguinaldo o Bono 14 como concepto fijo, o hay líneas así en la cadena de antigüedad que
 * se atribuyen a un período calculado (§26.6): lo mensualizado se trata como salario y la prestación se vuelve a deber.
 * Las líneas de ese período ya cuentan como pagadas y no se pagan dos veces; el aviso es para que la empresa lo revise.
 */
export function avisosDeLaPrestacionPorCondicion(
  relacion: RelacionPorLiquidar,
  computos: readonly ComputoDeFiniquito[],
): AvisoDeRecibo[] {
  const delPeriodo = computos.filter(({ prestacion }) => prestacion !== 'vacaciones');
  const atribuido = delPeriodo.some(({ parametros }) => Number(parametros['pagadoPorCondicion'] ?? 0) > 0);
  const fijaConPago = relacion.prestacionFijaEnLaCondicion && delPeriodo.some(({ monto }) => monto > 0);
  return atribuido || fijaConPago ? [aviso('prestacion_por_condicion_por_revisar')] : [];
}

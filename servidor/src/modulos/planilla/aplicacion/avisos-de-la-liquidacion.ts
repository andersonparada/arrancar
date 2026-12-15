import { PRESTACIONES_DE_FINIQUITO, type ComputoDeFiniquito } from '../dominio/calculo/finiquito/tipos.js';
import type { AvisoDeRecibo } from '../dominio/calculo/salida.js';
import type { PoliticaDeFiniquito, RelacionPorLiquidar } from './puertos/puertos-de-finiquito.js';

const aviso = (codigo: string): AvisoDeRecibo => ({ codigo, detalle: null });

/**
 * ¿Queda una indemnización por pagar fuera del sistema (fase 2)? Un despido injustificado de un contrato indefinido o que
 * se tiene por indefinido (CT arts. 26 y 78), el fin de plazo de un contrato que se tiene por indefinido, o la terminación
 * del patrono antes del plazo pactado (art. 84).
 */
function debeIndemnizacion(relacion: RelacionPorLiquidar): boolean {
  const comoIndefinido = relacion.tipoDeContrato === 'indefinido' || relacion.posibleContratoIndefinido;
  const injustificado = relacion.causaDeFin === 'despido_injustificado';
  const vencePlazoComoIndefinido = relacion.causaDeFin === 'fin_de_plazo_u_obra' && relacion.posibleContratoIndefinido;
  return (injustificado && comoIndefinido) || vencePlazoComoIndefinido || terminoAntesDelPlazo(relacion);
}

/** El patrono terminó un plazo fijo con fecha antes de lo pactado (CT art. 84). */
function terminoAntesDelPlazo(relacion: RelacionPorLiquidar): boolean {
  return (
    relacion.causaDeFin === 'despido_injustificado' &&
    relacion.tipoDeContrato !== 'indefinido' &&
    relacion.modalidadDelPlazo === 'fecha' &&
    relacion.fechaDeFinEstimada !== null &&
    relacion.fechaDeFin < relacion.fechaDeFinEstimada
  );
}

/**
 * Los avisos de la relación y de lo que la empresa dejó fuera del documento (sin cifras): lo que el finiquito no calcula
 * y debe saber quien lo firma (indemnización, prestación post mortem) y lo que quedó pendiente de otras relaciones.
 */
export function avisosDeLaRelacion(relacion: RelacionPorLiquidar, politica: PoliticaDeFiniquito): AvisoDeRecibo[] {
  const avisos: AvisoDeRecibo[] = [];
  if (debeIndemnizacion(relacion)) avisos.push(aviso('indemnizacion_fuera_del_sistema'));
  if (terminoAntesDelPlazo(relacion)) avisos.push(aviso('terminacion_antes_del_plazo'));
  if (relacion.causaDeFin === 'fallecimiento') avisos.push(aviso('prestacion_post_mortem_fuera_del_sistema'));
  if (relacion.esMadre) avisos.push(aviso('terminacion_con_posible_inamovilidad'));
  if (relacion.relacionAnteriorSinFiniquito) avisos.push(aviso('relacion_anterior_sin_finiquito'));
  if (PRESTACIONES_DE_FINIQUITO.some((prestacion) => !politica.prestaciones.includes(prestacion))) {
    avisos.push(aviso('prestaciones_fuera_de_este_documento'));
  }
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

import { ErrorEsperado } from '../../../../core/compartido/dominio/errores.js';
import { CODIGO_SIN_REGLA } from '../../../dominio/hechos/errores-de-hechos.js';
import type { EstadoDeHecho } from '../../../dominio/hechos/estado-de-hecho.js';
import type { CancelacionPlanificada, EventoParaRegla, PlanDeHecho } from '../../../dominio/hechos/plan-de-hecho.js';
import type { HechoPorAnotar } from '../../puertos/puertos-de-hechos.js';

export const hechoDe = (evento: EventoParaRegla, fechaDelHecho: string, estado: EstadoDeHecho): HechoPorAnotar => ({
  eventoId: evento.id,
  nombre: evento.nombre,
  fechaDelHecho,
  estado,
  aperturaVista: evento.aperturaVista,
});

/** Un error esperado de Contabilidad queda en el hecho; lo demás (un fallo de la base) sigue de largo y deshace todo. */
export function conError(evento: EventoParaRegla, fecha: string, error: unknown): HechoPorAnotar {
  if (!(error instanceof ErrorEsperado)) throw error;
  return {
    ...hechoDe(evento, fecha, 'con_error'),
    errorCodigo: error.codigo,
    errorDetalle: error.message.slice(0, 500),
  };
}

/** El hecho de un movimiento sin regla: a la vista, con su explicación, hasta que alguien lo resuelva. */
export function sinRegla(
  evento: EventoParaRegla,
  fecha: string,
  { detalle, codigo = CODIGO_SIN_REGLA }: Pick<Extract<PlanDeHecho, { tipo: 'sin_regla' }>, 'detalle' | 'codigo'>,
): HechoPorAnotar {
  return enEspera(evento, fecha, { tipo: 'en_espera', codigo, detalle, partidas: [] });
}

/** El hecho de un plan en espera: `con_error` con el código de por qué espera. */
export function enEspera(
  evento: EventoParaRegla,
  fecha: string,
  { codigo, detalle }: Extract<PlanDeHecho, { tipo: 'en_espera' }>,
): HechoPorAnotar {
  return { ...hechoDe(evento, fecha, 'con_error'), errorCodigo: codigo, errorDetalle: detalle.slice(0, 500) };
}

/**
 * El estado de una cancelación ya aplicada. Si era anterior al inicio y no había partida que deshacer, la recogió la
 * apertura: queda `anterior_al_inicio`.
 */
export function estadoDeLaCancelacion(
  plan: CancelacionPlanificada,
  deshechas: number,
  fechaDeInicio: string,
): EstadoDeHecho {
  if (deshechas > 0) return 'contabilizado';
  return plan.fechaDelHecho < fechaDeInicio ? 'anterior_al_inicio' : 'sin_partida';
}

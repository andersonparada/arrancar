import type { SituacionDeJornada } from '../../aplicacion/dto/jornada-de-cuadrilla.dto.js';
import type { RepartoEnPlanilla } from '../../aplicacion/puertos/puertos-de-cuadrillas.js';
import type { PropiedadesDeJornada } from '../../dominio/cuadrillas/datos-de-jornada.js';

/** En qué va la jornada: anulada, de contratista, sin repartir, o repartida según su planilla. */
export function situacionDeLaJornada(
  jornada: Readonly<PropiedadesDeJornada>,
  reparto: RepartoEnPlanilla,
): SituacionDeJornada {
  if (jornada.estado === 'anulada') return 'anulada';
  if (jornada.clase === 'contratista') return 'de_contratista';
  if (jornada.repartidaEn === null) return 'sin_repartir';
  if (reparto === 'cerrada') return 'en_planilla_cerrada';
  return reparto === 'calculada' ? 'en_planilla_calculada' : 'repartida';
}

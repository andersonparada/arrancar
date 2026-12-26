import type { TipoDePlanilla } from '../../../dominio/datos-de-planilla.js';
import type { PropiedadesDePlanilla } from '../../../dominio/planilla.js';
import type { PersonaSinIgss } from '../../puertos/puertos-de-recibos.js';
import type { DependenciasDeCalculo } from './dependencias-de-calculo.js';

/** El aguinaldo y el Bono 14 no llevan cuotas del IGSS: no hay qué explicar. */
const SIN_CUOTAS: readonly TipoDePlanilla[] = ['aguinaldo', 'bono_14'];

/** Las personas sin afiliar de una planilla que calcula cuotas. Corre dentro de la unidad de trabajo. */
export async function personasSinIgssDe(
  { aprobacion }: Pick<DependenciasDeCalculo, 'aprobacion'>,
  { id, tipo }: Readonly<PropiedadesDePlanilla>,
): Promise<PersonaSinIgss[]> {
  return SIN_CUOTAS.includes(tipo) ? [] : aprobacion.personasSinIgss(id.valor);
}

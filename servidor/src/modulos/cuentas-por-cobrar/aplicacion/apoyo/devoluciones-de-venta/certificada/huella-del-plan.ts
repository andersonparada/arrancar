import { huellaDeLoQueSeVaAHacer } from '../../../../dominio/camino-de-devolucion.js';
import type { PlanDeDevolucion } from '../preparador.js';

export function huellaDelPlan({ totalCentavos, reparto, medio, turno }: PlanDeDevolucion): string {
  const { aLaDeudaCentavos, entregadoCentavos, aFavorCentavos } = reparto;
  return huellaDeLoQueSeVaAHacer({
    ...{ totalCentavos, aLaDeudaCentavos, entregadoCentavos, aFavorCentavos },
    medioId: medio?.id ?? null,
    turnoId: turno?.id.valor ?? null,
  });
}

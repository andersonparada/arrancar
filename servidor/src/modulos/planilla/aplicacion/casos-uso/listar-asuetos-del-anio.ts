import type { AsuetoDePlanilla } from '../../dominio/asuetos-de-planilla.js';
import type { CalendarioLaboralDePlanilla } from '../calendario-laboral-de-planilla.js';

/** El calendario de asuetos que paga la planilla en un año (los del core con lo que una ley agregó o quitó). */
export class ListarAsuetosDelAnio {
  constructor(private readonly calendario: CalendarioLaboralDePlanilla) {}

  ejecutar(anio: number): Promise<AsuetoDePlanilla[]> {
    return this.calendario.asuetosDelAnio(anio);
  }
}

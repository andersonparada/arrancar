import type { PlanillaParaLeer } from '../../aplicacion/puertos/puertos-de-calculo.js';
import type { RelacionPorLiquidar } from '../../aplicacion/puertos/puertos-de-finiquito.js';
import { esDePrestacionAnual } from '../../dominio/datos-de-planilla.js';
import { LectorDeRelacionesDePrestacionDrizzle } from './lector-de-relaciones-de-prestacion.drizzle.js';
import { LectorDeRelacionesPorLiquidarDrizzle } from './lector-de-relaciones-por-liquidar.drizzle.js';

/**
 * Las relaciones de una planilla ya calculada, según su tipo: quien las vuelve a leer al aprobar (lo ya pagado y los
 * pagos de más) sirve igual al finiquito y a la planilla de una prestación anual.
 */
export class LectorDeRelacionesSegunElTipo extends LectorDeRelacionesPorLiquidarDrizzle {
  private readonly deLaPrestacion = new LectorDeRelacionesDePrestacionDrizzle();

  override leer(planilla: PlanillaParaLeer): Promise<RelacionPorLiquidar[]> {
    return esDePrestacionAnual(planilla.tipo) ? this.deLaPrestacion.leer(planilla) : super.leer(planilla);
  }
}

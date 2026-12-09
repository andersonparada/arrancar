import type { UsoDePlanilla } from '../aplicacion/puertos/puertos-de-la-ficha.js';

/**
 * Mientras no existan las planillas ni los recibos (PL-4), nada tiene recibos y ningún período está aprobado. PL-4
 * reemplaza esta clase por una que consulte `planilla.recibos` y suma los disparadores hermanos de la base (§5.24) que
 * impiden cambiar una condición con recibos aunque alguien se salte el caso de uso.
 */
export class UsoDePlanillaSinPlanillas implements UsoDePlanilla {
  async trabajadorConRecibos(): Promise<boolean> {
    return false;
  }

  async condicionConRecibos(): Promise<boolean> {
    return false;
  }

  async periodoAprobadoDelGrupo(): Promise<boolean> {
    return false;
  }

  async planillaPosterior(): Promise<boolean> {
    return false;
  }
}

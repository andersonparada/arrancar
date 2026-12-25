import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import {
  bajandoElDinero,
  CasoDeUsoConFuncion,
  segunLaOperacion,
  type GuardiaDeFunciones,
} from '../../guardia-de-funciones.js';

/**
 * Atiende `cuentas-por-cobrar.tomar_dinero_guardado`: solo toma los candados, en el mismo orden que quien saca. Duran lo
 * que la transacción de quien los pide.
 */
export class TomarElDineroGuardado extends CasoDeUsoConFuncion<void, void> {
  readonly requisito = bajandoElDinero(segunLaOperacion('El dinero sin caja existe sin ninguna función'));

  constructor(guardia: GuardiaDeFunciones) {
    super(guardia);
  }

  protected correr(_operador: Operador): Promise<void> {
    return Promise.resolve();
  }
}

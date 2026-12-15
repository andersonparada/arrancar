import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import type { FechasAbiertas } from '../aplicacion/puertos/asignaciones.js';

/** El primer día abierto que se le diga; `null` = todo abierto. */
export class FechasAbiertasFijas implements FechasAbiertas {
  constructor(public primerDia: string | null = null) {}

  async primerDiaAbierto(_operador: Operador, _fecha: string): Promise<string | null> {
    return this.primerDia;
  }
}

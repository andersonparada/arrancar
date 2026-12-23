import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import type { AutorizacionesDeOperacion, AutorizacionPorConsumir } from '../aplicacion/puertos/puertos-de-cobros.js';

/** Autorizaciones de un solo uso: se siembran con su acción y su hash y se consumen una vez. */
export class AutorizacionesEnMemoria implements AutorizacionesDeOperacion {
  vigentes = new Map<string, { accion: string; hash: string }>();

  async consumir(_operador: Operador, { autorizacionId, accion, hash }: AutorizacionPorConsumir): Promise<boolean> {
    const autorizacion = this.vigentes.get(autorizacionId);
    if (autorizacion?.accion !== accion || autorizacion.hash !== hash) return false;
    this.vigentes.delete(autorizacionId);
    return true;
  }
}

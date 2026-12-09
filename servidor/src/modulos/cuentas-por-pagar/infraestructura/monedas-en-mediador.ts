import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import '../../core/contratos/multimoneda.contratos.js';
import { ModuloNoDisponible } from '../../core/mediador/aplicacion/errores.js';
import { mediador } from '../../core/mediador/contexto.js';
import { tiposDeCambio } from '../../core/monedas/contexto.js';
import type { TipoVigente } from '../../core/monedas/dominio/tipo-vigente.js';
import type { MonedasDelSaldo, TiposDeCambioPorPagar } from '../aplicacion/puertos/puertos-de-moneda.js';

/**
 * Las monedas disponibles las dice Multimoneda (orden `multimoneda.monedas_disponibles`): Cuentas por pagar no lo
 * importa. Con el módulo inactivo en la cuenta no hay monedas extranjeras.
 */
export class MonedasEnMediador implements MonedasDelSaldo {
  async disponibles(operador: Operador): Promise<string[]> {
    try {
      const { monedas } = await mediador.enviar(operador, 'multimoneda.monedas_disponibles', {});
      return monedas.map((moneda) => moneda.codigo);
    } catch (error) {
      if (error instanceof ModuloNoDisponible) return [];
      throw error;
    }
  }
}

/** El servicio `tiposDeCambio` del núcleo (uno solo para todo el servidor). */
export class TiposDeCambioEnElNucleo implements TiposDeCambioPorPagar {
  vigente(moneda: string, fecha: string): Promise<TipoVigente> {
    return tiposDeCambio.vigente(moneda, fecha);
  }
}

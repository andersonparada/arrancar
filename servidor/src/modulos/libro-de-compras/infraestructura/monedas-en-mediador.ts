import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import '../../core/contratos/multimoneda.contratos.js';
import { ModuloNoDisponible } from '../../core/mediador/aplicacion/errores.js';
import { mediador } from '../../core/mediador/contexto.js';
import { tiposDeCambio } from '../../core/monedas/contexto.js';
import type { TipoVigente } from '../../core/monedas/dominio/tipo-vigente.js';
import type { MonedasDelDocumento, TiposDeCambioDelDocumento } from '../aplicacion/puertos/puertos-de-moneda.js';

/**
 * Las monedas disponibles las dice Multimoneda (orden `multimoneda.monedas_disponibles`): Libro de compras no lo importa.
 * Con el módulo inactivo en la cuenta no hay monedas extranjeras y el documento solo puede ser en quetzales.
 */
export class MonedasEnMediador implements MonedasDelDocumento {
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
export class TiposDeCambioEnElNucleo implements TiposDeCambioDelDocumento {
  vigente(moneda: string, fecha: string): Promise<TipoVigente> {
    return tiposDeCambio.vigente(moneda, fecha);
  }
}

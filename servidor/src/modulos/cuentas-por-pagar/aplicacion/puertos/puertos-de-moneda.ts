import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type { TipoVigente } from '../../../core/monedas/dominio/tipo-vigente.js';

/** Las monedas extranjeras que se pueden usar en un saldo inicial: las de Multimoneda, si el módulo está activo. */
export interface MonedasDelSaldo {
  /** Códigos sin GTQ; vacío si Multimoneda no está activo en la cuenta. */
  disponibles(operador: Operador): Promise<string[]>;
}

/** El tipo de cambio que rige en una fecha (servicio `tiposDeCambio` del núcleo). */
export interface TiposDeCambioPorPagar {
  /** @throws TipoDeCambioNoDisponible si no hay tipo utilizable para esa fecha. */
  vigente(moneda: string, fecha: string): Promise<TipoVigente>;
}

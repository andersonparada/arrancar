import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type { TipoVigente } from '../../../core/monedas/dominio/tipo-vigente.js';

/** Las monedas extranjeras que se pueden usar: las activas del catálogo, si el módulo Multimoneda está activo. */
export interface MonedasDelDocumento {
  /** Códigos sin GTQ; vacío si Multimoneda no está activo en la cuenta. */
  disponibles(operador: Operador): Promise<string[]>;
}

/** El tipo de cambio que rige en una fecha (servicio `tiposDeCambio` del núcleo). */
export interface TiposDeCambioDelDocumento {
  /** @throws TipoDeCambioNoDisponible si no hay tipo utilizable. */
  vigente(moneda: string, fecha: string): Promise<TipoVigente>;
}

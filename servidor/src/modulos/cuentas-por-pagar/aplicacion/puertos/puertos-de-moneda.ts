import type { ContextoEmpresa } from '../../../core/compartido/aplicacion/contexto-empresa.js';
import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type { LetrasDeMoneda } from '../../../core/compartido/dominio/monto-en-letras.js';
import type { TipoVigente } from '../../../core/monedas/dominio/tipo-vigente.js';

/** Las monedas extranjeras que se pueden usar en un saldo inicial: las de Multimoneda, si el módulo está activo. */
export interface MonedasDelSaldo {
  /** Códigos sin GTQ; vacío si Multimoneda no está activo en la cuenta. */
  disponibles(operador: Operador): Promise<string[]>;
}

/** El tipo de cambio que rige en una fecha (servicio `tiposDeCambio` del núcleo) y las políticas de moneda de la empresa. */
export interface TiposDeCambioPorPagar {
  /** @throws TipoDeCambioNoDisponible si no hay tipo utilizable para esa fecha. */
  vigente(moneda: string, fecha: string): Promise<TipoVigente>;
  /**
   * Si el ajuste de saldo y la aplicación manual piden confirmar el tipo anterior cuando falta la publicación de la fecha
   * (U-2; configuración de la empresa, encendida por omisión).
   */
  pideConfirmarElTipoAnterior(contexto: ContextoEmpresa): Promise<boolean>;
  /**
   * Si una deuda en moneda extranjera se puede pagar con una tarjeta en quetzales, con el tipo acordado del comprobante
   * (U-4; configuración de la empresa, encendida por omisión).
   */
  permiteTarjetaEnQuetzalesConDeudaExtranjera(contexto: ContextoEmpresa): Promise<boolean>;
  /**
   * Si un saldo inicial en moneda extranjera avisa que su corte no es fin de mes (U-9; configuración de Multimoneda de la
   * empresa, encendida por omisión).
   */
  avisaCorteQueNoEsFinDeMes(contexto: ContextoEmpresa): Promise<boolean>;
}

/** Cómo se nombra una moneda en letras (catálogo del núcleo): «dólar» y «dólares». */
export interface LetrasDeLasMonedas {
  /** Las letras de la moneda; `null` si el catálogo no las tiene (entonces se usa el código). */
  de(moneda: string): Promise<LetrasDeMoneda | null>;
}

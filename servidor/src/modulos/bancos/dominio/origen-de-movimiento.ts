/** De dónde viene un movimiento que generó otro módulo (P6): su clave y el id del documento. */
export interface OrigenDeMovimiento {
  modulo: string;
  documentoId: string;
  /** Es el retiro de efectivo con el que el módulo paga después (el flujo lo avisa en su leyenda). */
  esRetiroDeEfectivo?: boolean;
}

export { MODULO_CUENTAS_POR_PAGAR } from './conceptos-reservados.js';

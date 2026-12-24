import type { FuncionesDeEmpresa } from '../../dominio/funciones-de-empresa.js';

/** La fila de funciones de la empresa de la unidad de trabajo en curso. */
export interface FuncionesDeLaEmpresa {
  /** Lee con la transacción en curso; `null` si la fila falta (nunca se asume un valor). */
  leer(): Promise<FuncionesDeEmpresa | null>;
  guardar(funciones: FuncionesDeEmpresa): Promise<void>;
}

/**
 * El candado consultivo por empresa que ordena a quien usa una función con quien la cambia. Es de transacción: se
 * suelta solo al confirmar o deshacer. Quien opera lo toma **compartido** y quien cambia las funciones, **exclusivo**,
 * así ninguna venta a crédito entra mientras se apaga la cartera.
 */
export interface CandadoDeFunciones {
  tomarCompartido(): Promise<void>;
  /** Un solo hecho que baja el dinero guardado a la vez por empresa; hasta el fin de la transacción. */
  tomarDelDineroGuardado(): Promise<void>;
  /** Con espera acotada: si no lo consigue a tiempo lanza `FuncionesOcupadas`. */
  tomarExclusivo(): Promise<void>;
}

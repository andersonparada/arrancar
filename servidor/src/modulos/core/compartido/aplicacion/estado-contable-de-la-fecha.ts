import type { Operador } from './operador.js';

/** Si una fecha todavía admite cambios en la contabilidad de la empresa. */
export interface EstadoContableDeLaFecha {
  abierta: boolean;
  /** El primer día en que se puede escribir desde la fecha (ella misma si está abierta); `null` sin Contabilidad. */
  primerDiaAbierto: string | null;
  /** El mes ya no se reabre (se imprimió en definitivo o cerró el ejercicio). */
  definitiva: boolean;
}

/**
 * Lo que los módulos preguntan a Contabilidad antes de anular o eliminar algo (`contabilidad.estado_de_la_fecha`). Sin
 * Contabilidad activa, o sin respuesta, toda fecha se considera abierta.
 */
export interface PeriodosContables {
  estadoDe(operador: Operador, fecha: string): Promise<EstadoContableDeLaFecha>;
}

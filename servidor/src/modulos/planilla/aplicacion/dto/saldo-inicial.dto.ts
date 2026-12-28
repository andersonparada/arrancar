import type { ConfirmacionesDePendienteEnCero } from '../../dominio/confirmacion-de-pendientes-en-cero.js';
import type { DatosDeSaldoInicial } from '../../dominio/saldo-inicial.js';

/** Los montos de un saldo con las confirmaciones de lo pendiente en cero (no se guardan). */
export type DatosConConfirmaciones = DatosDeSaldoInicial & ConfirmacionesDePendienteEnCero;

/** Un saldo inicial tal como lo ve el usuario: todo es dinero, así que solo lo ve quien tiene `planilla.montos.ver`. */
export interface SaldoInicialDto extends DatosDeSaldoInicial {
  id: string;
  trabajadorId: string;
  trabajadorNombre: string;
  trabajadorCodigo: string;
  relacionId: string;
  /** Cuándo empezó la relación laboral a la que pertenece el saldo. */
  fechaDeInicioDeLaRelacion: string;
  /** Desde cuándo corre la antigüedad de la relación (puede ser anterior a su inicio). */
  antiguedadDesde: string;
  fechaDeCorte: string;
}

/** Lo que se recibe para cargar el saldo de una persona: sus datos y de quién es (la relación la deduce el sistema). */
export interface SolicitudDeSaldoInicial extends DatosDeSaldoInicial, ConfirmacionesDePendienteEnCero {
  trabajadorId: string;
}

/** Una persona que se puede elegir al cargar saldos iniciales. */
export type TrabajadorParaSaldo = { id: string; nombre: string; codigo: string };

/** La relación laboral de una persona que ya existía al corte, con la ubicación que el saldo copia. */
export interface RelacionAnteriorAlCorte {
  relacionId: string;
  antiguedadDesde: string;
  localidadId: string;
  grupoDePagoId: string | null;
}

/** La suma de lo cargado en cada provisión (dos decimales); nunca por persona. */
export interface TotalesDeProvisiones {
  /** Cuántos saldos suman. */
  saldos: number;
  aguinaldo: string;
  bono14: string;
  vacaciones: string;
  indemnizacion: string;
}

/**
 * El cuadre propio de Planilla (§29): los totales por tipo de provisión que ve el usuario. `parcial` dice que hay saldos de
 * localidades o grupos que el usuario no ve y que, por tanto, el total no es el de toda la empresa.
 */
export interface TotalesDeProvisionesDto extends TotalesDeProvisiones {
  parcial: boolean;
}

import type { DatosDeSaldoInicial } from '../../dominio/saldo-inicial.js';

/** Un saldo inicial tal como lo ve el usuario: todo es dinero, así que solo lo ve quien tiene `planilla.montos.ver`. */
export interface SaldoInicialDto extends DatosDeSaldoInicial {
  id: string;
  trabajadorId: string;
  trabajadorNombre: string;
  trabajadorCodigo: string;
  relacionId: string;
  /** Cuándo empezó la relación laboral a la que pertenece el saldo. */
  fechaDeInicioDeLaRelacion: string;
  fechaDeCorte: string;
}

/** Lo que se recibe para cargar el saldo de una persona: sus datos y de quién es (la relación la deduce el sistema). */
export interface SolicitudDeSaldoInicial extends DatosDeSaldoInicial {
  trabajadorId: string;
}

/** Una persona que se puede elegir al cargar saldos iniciales. */
export type TrabajadorParaSaldo = { id: string; nombre: string; codigo: string };

/** La relación laboral de una persona que ya existía al corte, con la ubicación que el saldo copia. */
export interface RelacionAnteriorAlCorte {
  relacionId: string;
  localidadId: string;
  grupoDePagoId: string | null;
}

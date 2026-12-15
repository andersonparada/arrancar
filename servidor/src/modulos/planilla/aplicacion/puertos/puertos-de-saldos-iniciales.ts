import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type { SaldoInicial, SaldoInicialId } from '../../dominio/saldo-inicial.js';
import type { RelacionAnteriorAlCorte, SaldoInicialDto, TrabajadorParaSaldo } from '../dto/saldo-inicial.dto.js';

/** La fecha de inicio de la empresa y si su carga inicial ya se cerró (`null` si todavía no tiene fecha). */
export interface EstadoDeLaCarga {
  fechaDeInicio: string | null;
  cerrada: boolean;
}

/**
 * La carga inicial de la empresa activa, que vive en Empresas. Corre dentro de la transacción de quien pregunta y toma
 * un bloqueo compartido: nadie cierra la carga ni cambia la fecha hasta que ella termine.
 */
export interface CargaInicial {
  obtener(operador: Operador): Promise<EstadoDeLaCarga>;
}

/** Guarda y recupera los saldos iniciales para modificarlos. La seguridad por empresa y alcance (RLS) limita lo que se ve. */
export interface RepositorioDeSaldosIniciales {
  buscar(id: SaldoInicialId): Promise<SaldoInicial | null>;
  /** ¿Ya hay saldo inicial de la relación? */
  existeDeLaRelacion(relacionId: string): Promise<boolean>;
  agregar(saldo: SaldoInicial): Promise<void>;
  guardar(saldo: SaldoInicial): Promise<void>;
  eliminar(saldo: SaldoInicial): Promise<void>;
  /** Pone el día de corte nuevo a todos los saldos de la empresa, los vea o no el usuario (la fecha de inicio cambió). */
  reubicar(fechaDeCorte: string): Promise<void>;
}

/** Lecturas para pantallas, el Excel y la revisión del cierre: datos planos. */
export interface ConsultasDeSaldosIniciales {
  /** Ordenados por nombre de la persona. */
  listar(): Promise<SaldoInicialDto[]>;
  /** @throws RecursoNoEncontrado si no existe o el usuario no lo ve. */
  obtener(saldoId: string): Promise<SaldoInicialDto>;
  /**
   * Las personas que el usuario ve con una relación vigente al corte, activas o no (quien terminó después del corte también
   * necesita su saldo), por nombre y código. Son las opciones del Excel y del selector.
   */
  trabajadoresAlCorte(fechaDeCorte: string): Promise<TrabajadorParaSaldo[]>;
  /**
   * La última relación de la persona iniciada al corte o antes (la vigente al corte o la más reciente), o `null`.
   * @throws RecursoNoEncontrado si la persona no existe o el usuario no la ve.
   */
  relacionAnteriorAlCorte(trabajadorId: string, fechaDeCorte: string): Promise<RelacionAnteriorAlCorte | null>;
  /**
   * Cuántos saldos hay y cuántas relaciones vigentes al corte no tienen, **de toda la empresa** (sin el alcance del
   * usuario: solo conteos, nunca datos de nadie).
   */
  conteoDeLaRevision(fechaDeCorte: string): Promise<{ saldos: number; sinSaldo: number }>;
  /** Las personas con relación iniciada al corte o antes, vigente en él, sin saldo inicial; solo las que el usuario ve. */
  trabajadoresSinSaldo(fechaDeCorte: string): Promise<TrabajadorParaSaldo[]>;
  /** ¿Cuántos saldos de toda la empresa son de relaciones iniciadas desde la fecha (la de inicio propuesta)? Sin alcance. */
  saldosConRelacionDesde(fecha: string): Promise<number>;
}

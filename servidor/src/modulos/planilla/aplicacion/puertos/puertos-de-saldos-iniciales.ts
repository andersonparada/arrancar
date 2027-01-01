import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type { SaldoInicial, SaldoInicialId } from '../../dominio/saldo-inicial.js';
import type { ContextoEmpresa } from '../../../core/compartido/aplicacion/contexto-empresa.js';
import type { BanderasDeSaldo } from '../../dominio/coherencia-de-la-carga.js';
import type {
  RelacionAnteriorAlCorte,
  SaldoInicialDto,
  TotalesDeProvisiones,
  TrabajadorParaSaldo,
} from '../dto/saldo-inicial.dto.js';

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

/** Los ajustes de la carga inicial que lee la revisión del cierre (`planilla.carga_inicial.*` y la política de indemnización). */
export interface AjustesDeLaCarga {
  politicaDeIndemnizacion: 'ninguna' | 'fiscal';
  montosEnRevision: 'ninguno' | 'totales';
  topeDeDiasDeVacaciones: number;
  /** `planilla.contabilidad.registrar_provisiones`: sin registrarlas, la provisión declarada no se compara. */
  registraProvisiones: boolean;
}

/** De dónde salen los ajustes de la carga: la configuración de la empresa. */
export interface ConfiguracionDeLaCarga {
  leer(contexto: ContextoEmpresa): Promise<AjustesDeLaCarga>;
}

/** Si el operador puede ver montos (`planilla.montos.ver`); la revisión del cierre solo le muestra dinero a quien puede. */
export interface PermisoDeMontos {
  puedeVer(operador: Operador): Promise<boolean>;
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
  /** Las aprobadas de toda la empresa terminadas antes de la fecha, sin alcance; `null` si no hay ninguna. */
  planillasAprobadasAntesDe(fecha: string): Promise<{ cantidad: number; primera: string } | null>;
  /**
   * Una bandera por saldo de **toda la empresa** (sin el alcance del usuario): solo si cada cifra es o no cero, nunca el
   * dinero. `topeDeDias` es el de las vacaciones pendientes que ya se consideran altas.
   */
  banderasDeLaRevision(fechaDeCorte: string, topeDeDias: number): Promise<BanderasDeSaldo[]>;
  /** Las personas de la lista que el usuario ve, para nombrarlas en la revisión. */
  trabajadoresPorId(ids: readonly string[]): Promise<TrabajadorParaSaldo[]>;
  /** La suma de las provisiones de los saldos que el usuario ve. */
  totalesVisibles(): Promise<TotalesDeProvisiones>;
  /** La suma de las provisiones de **toda la empresa**, sin el alcance del usuario (una función de la base; sin nombres). */
  totalesDeLaEmpresa(): Promise<TotalesDeProvisiones>;
}

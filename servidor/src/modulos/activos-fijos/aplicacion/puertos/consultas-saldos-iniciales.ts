import type { SaldoInicialDto } from '../dto/saldo-inicial.dto.js';

/** Lo que la fecha de inicio nueva dejaría fuera de lugar (§8). */
export interface ConflictosConLaFechaDeInicio {
  /** Saldos iniciales con adquisición o inicio de uso igual o posterior a la fecha nueva. */
  saldosConFechaPosterior: number;
  /** Activos de otro origen en uso desde antes de la fecha nueva. */
  otrosConUsoAnterior: number;
  /**
   * Activos de otro origen, todavía sin uso antes de la fecha nueva, con adquisición anterior a ella y sin una línea del
   * libro que los respalde (una compra anterior sí los respalda, AF-3d).
   */
  otrosConAdquisicionAnterior: number;
  /** Mejoras y costos posteriores vigentes con fecha anterior a la nueva. */
  mejorasAnteriores: number;
  /** Saldos iniciales con una división vigente (sus tramos no se mueven con la fecha: AFI-5). */
  saldosConDivisiones: number;
  /** Notas de crédito sin marca aplicadas a un activo del balance con fecha de asiento anterior a la nueva (CT-ORI-g). */
  notasSinMarcaAnteriores: number;
  hayCierres: boolean;
}

/** Lecturas de los saldos iniciales para pantallas y para el cierre de la carga. */
export interface ConsultasSaldosIniciales {
  listar(): Promise<SaldoInicialDto[]>;
  /** @throws RecursoNoEncontrado si el activo no existe, no es de la empresa o no viene de un saldo inicial. */
  obtener(activoId: string): Promise<SaldoInicialDto>;
  conflictosConLaFechaDeInicio(fechaDeInicio: string): Promise<ConflictosConLaFechaDeInicio>;
}

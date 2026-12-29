import type { CifraDeCierre, HallazgoDeCierre } from '../../dominio/cierre/revision-de-cierre.js';
import type { ClaveDePeriodo, EstadoDePeriodo, MotivoDePeriodoDefinitivo } from '../../dominio/periodo.js';
import type { FaltanteDto } from './ejercicio.dto.js';
import type { ResultadoDeReproceso } from './hecho.dto.js';

/** El reproceso previo a revisar un mes: `conError` cuenta solo lo que afecta a ese mes (su fecha o antes). */
export interface ReprocesoDelCierre extends ResultadoDeReproceso {
  /** Siguen con error pero son de meses posteriores: no cuentan en este cierre. */
  conErrorPosteriores: number;
}

/** Lo que se ve antes de cerrar un mes (§3.7), con la huella para saber si algo cambió entre revisar y cerrar. */
export interface RevisionDelCierreDto {
  ejercicio: number;
  mes: number;
  /** Lo que impide cerrar el mes aunque se escriba un motivo (diciembre con el año anterior abierto). */
  faltantes: FaltanteDto[];
  hallazgos: HallazgoDeCierre[];
  cifras: CifraDeCierre[];
  /** Verdadero si algún hallazgo pide motivo para cerrar. */
  exigeMotivo: boolean;
  huella: string;
  /** Lo que el reproceso previo hizo con los hechos pendientes. */
  reproceso: ReprocesoDelCierre;
}

export interface PeriodoDto {
  ejercicio: number;
  mes: number;
  desde: string;
  hasta: string;
  estado: EstadoDePeriodo;
  vecesReabierto: number;
  definitivoPor: MotivoDePeriodoDefinitivo | null;
  cerradoEn: string | null;
  cerradoPor: string | null;
  motivoDeCierre: string | null;
}

/** Los períodos que existen y cuál toca cerrar (`null` si la contabilidad aún no empieza). */
export interface EstadoDeLosPeriodosDto {
  siguienteMes: ClaveDePeriodo | null;
  /** Un mes que quedó abierto aunque ya se cerró uno posterior (diciembre, con enero cerrado). */
  mesPendienteAnterior: ClaveDePeriodo | null;
  /** El último período cerrado: el único que se puede reabrir. */
  ultimoCerrado: ClaveDePeriodo | null;
  /** El año terminado más antiguo sin cerrar. */
  ejercicioPorCerrar: number | null;
  /** El año cuyo cierre se puede reabrir ahora. */
  ejercicioReabrible: number | null;
  periodos: PeriodoDto[];
}

/** Lo que dejó el cierre: el período y cuánto se numeró y se guardó. */
export interface CierreDto {
  periodo: PeriodoDto;
  /** Cuántas partidas recibieron su número de Diario. */
  partidasNumeradas: number;
  /** Cuántas cuentas quedaron con saldos del período. */
  cuentasConSaldos: number;
}

/** Lo que dejó regenerar un período. */
export interface RegeneracionDto extends ClaveDePeriodo {
  /** Las partidas automáticas que se anularon. */
  anuladas: number;
  reproceso: ResultadoDeReproceso;
}

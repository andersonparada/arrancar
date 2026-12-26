import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type { LaborPendiente } from '../../dominio/mano-de-obra-estimada.js';

/** Una labor de «El día de la cuadrilla» en una siembra. */
export interface LaborDelDiaAnotada {
  laborDelDiaId: string;
  localidadId: string;
  fecha: string;
}

/** La mano de obra anotada en «El día de la cuadrilla» que la siembra todavía no tiene como costo. */
export interface ManoDeObraDePlanilla {
  /**
   * Lo pendiente de cada labor vigente de la siembra que paga Planilla. Nulo si Planilla está apagada o la siembra no
   * tiene labores de esas: entonces no se ofrece ni se nombra.
   */
  delCiclo(operador: Operador, cicloId: string): Promise<LaborPendiente[] | null>;
}

/** Lo mismo para varias siembras a la vez, cuando solo importa saber si falta algo. */
export interface ManoDeObraPorSumar {
  /** Si alguna de esas labores está pendiente de sumarse al costo de su siembra. Falso con Planilla apagada. */
  faltaPorSumar(operador: Operador, labores: readonly LaborDelDiaAnotada[]): Promise<boolean>;
  /**
   * La cuota mínima del IGSS de esos meses que ya está en las cuentas como mano de obra y todavía no se reparte entre las
   * siembras, en centavos. Cero con Planilla apagada; `null` si la hay y quien pregunta no puede ver los montos.
   */
  cuotaMinimaSinRepartir?(operador: Operador, periodo: { desde: string; hasta: string }): Promise<number | null>;
}

/** Las prestaciones con que se estima lo pendiente cuando la empresa no fijó su porcentaje en Cultivos. */
export interface PrestacionesDeLoEstimado {
  /** En centésimas, lo que Planilla provisiona; nulo si la empresa fijó su propio porcentaje, que se respeta. */
  porOmision(operador: Operador): Promise<number | null>;
}

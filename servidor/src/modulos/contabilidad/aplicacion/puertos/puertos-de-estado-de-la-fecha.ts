import type { ClaveDePeriodo, EstadoDePeriodo } from '../../dominio/periodo.js';

/** Lo que Contabilidad sabe de un mes para decir si una fecha admite cambios. */
export interface CalendarioParaPreguntas {
  /** El estado del mes; `null` si el mes aún no existe (nace abierto). */
  estadoDelMes(clave: ClaveDePeriodo): Promise<EstadoDePeriodo | null>;
  /** El primer día en que se puede escribir desde `fecha`: ella misma si su mes está abierto, o el 1 del siguiente mes abierto. */
  primerDiaAbierto(fecha: string): Promise<string>;
}

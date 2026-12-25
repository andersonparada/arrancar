import type { ReglasDelComplemento } from '../../dominio/calculo/complementos-de-la-fecha.js';
import type { AsistenciaPorCompletar } from './puertos-de-atencion.js';

/** Los estimados de un renglón, en centavos; nulos si no se saben (o, lo aparte, si no hubo). */
export interface EstimadoGuardado {
  id: string;
  importe: number | null;
  complemento: number | null;
  aparte: number | null;
}

/** Lo que se lee y se escribe para volver a estimar días ya guardados. */
export interface EstimadosGuardados {
  asistencias(asistenciaIds: string[]): Promise<AsistenciaPorCompletar[]>;
  escribir(estimados: EstimadoGuardado[]): Promise<void>;
}

/** Lo que la empresa configuró y entra en el costo estimado. */
export interface ReglasDelEstimado extends ReglasDelComplemento {
  /** El divisor del séptimo: 5 o 6. */
  divisorDelSeptimo: number;
}

export interface LectorDeReglasDelEstimado {
  reglas(destino: { cuentaId: string; empresaId: string }): Promise<ReglasDelEstimado>;
}

/** Lo pendiente de una tarjeta de siembra en una fecha, de un mismo tipo de persona (sin decir quién). */
export interface FilaPendienteDeCosto {
  laborDelDiaId: string;
  fecha: string;
  conSueldo: boolean;
  cotiza: boolean;
  /** Pago directo y complementos de los renglones con estimado, en centavos. */
  salarialCentavos: number;
  /** Lo que se pagó con un monto aparte: sin séptimo. */
  aparteCentavos: number;
  /** Días (o su parte) de esos renglones, en diezmilésimas. */
  partes: number;
  pendientes: number;
  incompletos: number;
}

export interface ConsultasDeCostoEstimado {
  /** Solo si quien pregunta ve la localidad; si no, ninguna fila. */
  pendientes(localidadId: string, desde: string, hasta: string): Promise<FilaPendienteDeCosto[]>;
}

export interface ConsultasDeLaboresSinPlanilla {
  /** Lo pendiente de todas las labores (de siembra o no) hasta una fecha, en las localidades que el usuario ve. */
  pendientesDeTodas(hasta: string): Promise<FilaPendienteDeCosto[]>;
}

/** Si la empresa lleva la reserva para indemnizaciones (`planilla.provisiones.indemnizacion`). */
export interface LectorDeReservaDeIndemnizacion {
  lleva(operador: { cuentaId: string; empresaId: string }): Promise<boolean>;
}

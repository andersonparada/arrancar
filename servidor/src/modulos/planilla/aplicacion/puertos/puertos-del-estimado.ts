import type { ReglasDelComplemento } from '../../dominio/calculo/complementos-de-la-fecha.js';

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
  /** Días (o su parte) de esos renglones, en diezmilésimas. */
  partes: number;
  pendientes: number;
  incompletos: number;
}

export interface ConsultasDeCostoEstimado {
  /** Solo si quien pregunta ve la localidad; si no, ninguna fila. */
  pendientes(localidadId: string, desde: string, hasta: string): Promise<FilaPendienteDeCosto[]>;
}

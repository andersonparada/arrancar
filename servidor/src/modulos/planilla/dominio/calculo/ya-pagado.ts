import type { NovedadDeCalculo } from './entrada.js';

/** Lo que el séptimo de una semana ya pagó otra planilla aprobada: el monto (centavos) y los días acreditados con que se calculó (se llaman `laborados` desde antes de PL-DESC-a). */
export interface SeptimoYaPagado {
  monto: number;
  laborados: string;
}

/** Lo que otras planillas aprobadas ya pagaron de complementos en una fecha (centavos), y cuánto fue tiempo perdido. */
export interface ComplementoPagado {
  minimo: number;
  jornal: number;
  perdidoMinimo: number;
  perdidoJornal: number;
}

export const SIN_COMPLEMENTOS: ComplementoPagado = { minimo: 0, jornal: 0, perdidoMinimo: 0, perdidoJornal: 0 };

/**
 * Lo que las otras planillas aprobadas o pagadas del mismo período ya pagaron a la persona (`docs/modulos/diseno-planilla.md`
 * §24). El séptimo y el asueto de un jornalero dependen de toda la semana, y la complementaria paga la diferencia contra lo
 * ya pagado, nunca menos que la ley (CT arts. 126 y 129). En una ordinaria el lector solo llena el séptimo de la semana que
 * empezó antes de su período (PL-RANGO).
 */
export interface YaPagado {
  /** Las novedades del período que ya tomó otra planilla: cuentan para el séptimo y el promedio de los asuetos. */
  novedades: readonly NovedadDeCalculo[];
  /** El séptimo ya pagado, por inicio de la semana de trabajo. */
  septimo: ReadonlyMap<string, SeptimoYaPagado>;
  /** Lo de ese séptimo que pagó una planilla de vacaciones: la ordinaria rehecha también lo resta. */
  septimoEnVacaciones: ReadonlyMap<string, SeptimoYaPagado>;
  /** El asueto ya pagado (centavos) por el día que paga. */
  asuetoPorFecha: ReadonlyMap<string, number>;
  /** El de las líneas guardadas sin su día, por inicio de la semana de trabajo. */
  asueto: ReadonlyMap<string, number>;
  /** El primer día de incapacidad ya pagado (centavos), por fecha. */
  primerDia: ReadonlyMap<string, number>;
  /** Las fechas de asueto pagado dentro de una suspensión: el que abrió una racha fue su primer día. */
  asuetosEnSuspension: ReadonlySet<string>;
  /** Los complementos ya pagados, por fecha trabajada. */
  complementos: ReadonlyMap<string, ComplementoPagado>;
}

export const NADA_PAGADO: YaPagado = {
  novedades: [],
  septimo: new Map(),
  septimoEnVacaciones: new Map(),
  asueto: new Map(),
  asuetoPorFecha: new Map(),
  primerDia: new Map(),
  asuetosEnSuspension: new Set(),
  complementos: new Map(),
};

/**
 * Lleva la cuenta de lo ya pagado por semana o por fecha para restarlo del monto calculado: lo que se resta una vez no se
 * resta de nuevo (dos asuetos sin su día en la misma semana).
 */
export class CuentaDeLoPagado {
  private readonly restante: Map<string, number>;

  constructor(private readonly pagado: ReadonlyMap<string, number>) {
    this.restante = new Map(pagado);
  }

  /**
   * El monto sin lo ya pagado de esa semana (no baja de cero); descuenta de lo que queda por restar. `yaHabiaPago` sale de
   * lo pagado originalmente en la semana, aunque un asueto anterior ya haya consumido ese monto.
   */
  diferencia(semana: string, monto: number): { monto: number; yaHabiaPago: boolean } {
    const porRestar = this.restante.get(semana) ?? 0;
    const descontado = Math.min(porRestar, monto);
    this.restante.set(semana, porRestar - descontado);
    return { monto: monto - descontado, yaHabiaPago: (this.pagado.get(semana) ?? 0) > 0 };
  }
}

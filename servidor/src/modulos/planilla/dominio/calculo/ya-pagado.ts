import type { NovedadDeCalculo } from './entrada.js';

/** Lo que el séptimo de una semana ya pagó otra planilla aprobada: el monto (centavos) y los días laborados con que se calculó. */
export interface SeptimoYaPagado {
  monto: number;
  laborados: string;
}

/**
 * Lo que las otras planillas aprobadas o pagadas del mismo período ya pagaron a la persona (`docs/modulos/diseno-planilla.md`
 * §24). Solo lo llena el lector para una complementaria: el séptimo y el asueto de un jornalero dependen de toda la semana,
 * y la complementaria paga la diferencia contra lo ya pagado, nunca menos que la ley (CT arts. 126 y 129).
 */
export interface YaPagado {
  /** Las novedades del período que ya tomó otra planilla: cuentan para el séptimo y el promedio de los asuetos. */
  novedades: readonly NovedadDeCalculo[];
  /** El séptimo ya pagado, por inicio de la semana de trabajo. */
  septimo: ReadonlyMap<string, SeptimoYaPagado>;
  /** El asueto ya pagado (centavos), por inicio de la semana de trabajo. */
  asueto: ReadonlyMap<string, number>;
}

export const NADA_PAGADO: YaPagado = { novedades: [], septimo: new Map(), asueto: new Map() };

/**
 * Lleva la cuenta de lo ya pagado por semana para restarlo del monto calculado: lo que se resta una vez no se resta de
 * nuevo (dos asuetos en la misma semana).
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

import { diasDelPeriodo, primerDiaDelMes, sumarDias, ultimoDiaDelMes, type Periodo } from '../periodos-de-planilla.js';
import type { AsuetoDeCalculo, CondicionDeOtraFecha, NovedadDeCalculo } from './entrada.js';
import { estaEnElRango } from './calendario-de-calculo.js';

/** Una comisión con los días en que se ganó (PL-COM-d): de ese período salen los asuetos y el divisor. */
export interface ComisionGanada {
  periodo: Periodo;
  /** Centavos. */
  monto: number;
  /** Los días trabajados que se declararon al anotarla, para quien no anota los suyos. */
  diasDeclarados: string | null;
}

/** La de un recibo aprobado o pagado de otra planilla. */
export interface ComisionPagada extends ComisionGanada {
  /** Su recibo avisó que el asueto no se calculó (opción apagada): encenderla no lo reabre. */
  sinAsueto: boolean;
}

/** Lo que hace falta saber del período en que se ganaron las comisiones, aunque sea anterior a la planilla. */
export interface HistoriaDeComisiones {
  /** Todas las novedades vigentes de la persona en esas fechas (días, tareas, ausencias y goces), de cualquier planilla. */
  novedades: readonly NovedadDeCalculo[];
  asuetos: readonly AsuetoDeCalculo[];
  condiciones: readonly CondicionDeOtraFecha[];
  comisiones: readonly ComisionPagada[];
  /** El asueto de comisión ya pagado (centavos), por la fecha del asueto. */
  asuetosPagados: ReadonlyMap<string, number>;
}

/** De la anotación de la comisión, lo que dice cuándo se ganó. */
export type CuandoSeGano = Pick<NovedadDeCalculo, 'ganadaDesde' | 'ganadaHasta' | 'ganadaEn'>;

/** Los días en que se ganó: los anotados; en anotaciones viejas, su mes; sin nada, `porOmision`. */
export function periodoDeLaComision(anotada: CuandoSeGano | undefined, porOmision: Periodo): Periodo {
  const { ganadaDesde, ganadaHasta, ganadaEn } = anotada ?? {};
  if (ganadaDesde && ganadaHasta) return { desde: ganadaDesde, hasta: ganadaHasta };
  if (!ganadaEn) return porOmision;
  return mesDe(`${ganadaEn}-01`);
}

export const mesDe = (fecha: string): Periodo => ({ desde: primerDiaDelMes(fecha), hasta: ultimoDiaDelMes(fecha) });

export const esSemanal = (periodo: Periodo): boolean => diasDelPeriodo(periodo) <= 7;

/**
 * ¿La comisión de ese período paga el asueto de la fecha? La de una semana paga los de la semana siguiente (CT art. 129)
 * y, solo si la persona todavía no estaba la semana anterior, los de la propia. Las demás, los de su período.
 */
export function cubre(periodo: Periodo, fecha: string, inicioDeLaRelacion: string): boolean {
  if (!esSemanal(periodo)) return estaEnElRango(fecha, periodo);
  const siguiente = { desde: sumarDias(periodo.desde, 7), hasta: sumarDias(periodo.hasta, 7) };
  if (estaEnElRango(fecha, siguiente)) return true;
  return estaEnElRango(fecha, periodo) && inicioDeLaRelacion > sumarDias(periodo.hasta, -7);
}

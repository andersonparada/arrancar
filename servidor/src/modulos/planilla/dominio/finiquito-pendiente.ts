import { sumarDias } from './periodos-de-planilla.js';

/** Dónde está el finiquito de una relación terminada, al corte del reporte (`docs/modulos/diseno-planilla.md` §34). */
export type EstadoDelFiniquito =
  /** Hay un finiquito vigente en una planilla aprobada con su pago vigente al corte, o sin pago que hacer. */
  | 'liquidado'
  /** El finiquito está aprobado pero todavía no se paga. */
  | 'aprobado_sin_pagar'
  /** No hay finiquito, o está en borrador o calculado. */
  | 'sin_finiquito';

/** ¿Pasó el margen que la empresa se da para pagar el finiquito (`planilla.finiquito.dias_para_pagar`)? */
export function pasoElPlazoDelFiniquito(datos: { fechaDeFin: string; diasParaPagar: number }, corte: string): boolean {
  return sumarDias(datos.fechaDeFin, datos.diasParaPagar) <= corte;
}

/**
 * El aviso de una relación terminada que no está liquidada al corte: `finiquito_sin_pagar` si ya está aprobado,
 * `relacion_terminada_sin_finiquito` si no hay finiquito aprobado. Dentro del margen de días, o liquidada, no hay aviso.
 */
export function avisoDelFiniquitoPendiente(
  relacion: { fechaDeFin: string; diasParaPagar: number; estado: EstadoDelFiniquito },
  corte: string,
): 'finiquito_sin_pagar' | 'relacion_terminada_sin_finiquito' | null {
  if (relacion.estado === 'liquidado' || !pasoElPlazoDelFiniquito(relacion, corte)) return null;
  return relacion.estado === 'aprobado_sin_pagar' ? 'finiquito_sin_pagar' : 'relacion_terminada_sin_finiquito';
}

/** Cuántos meses completos pasaron desde el fin de la relación hasta el corte. */
export function mesesDesdeElFin(fechaDeFin: string, corte: string): number {
  const [anioFin, mesFin, diaFin] = fechaDeFin.split('-').map(Number) as [number, number, number];
  const [anio, mes, dia] = corte.split('-').map(Number) as [number, number, number];
  const meses = (anio - anioFin) * 12 + (mes - mesFin);
  return dia < diaFin ? meses - 1 : meses;
}

/** Meses desde el fin a partir de los cuales se avisa de la posible prescripción (CT arts. 260 y 264). */
export const MESES_DE_POSIBLE_PRESCRIPCION = 24;

import { sumarDias } from '../../core/calendario/dominio/fecha-iso.js';

/** Los días de retiro ya resueltos de una aplicación: los del producto, o los que corrigió quien aplicó (la etiqueta manda). */
export interface DiasDeRetiro {
  leche: number;
  carne: number;
}

/** Hasta qué día dura un retiro; sin días de retiro no hay retiro (`null`). */
export function fechaDeRetiro(fecha: string, dias: number): string | null {
  return dias > 0 ? sumarDias(fecha, dias) : null;
}

/**
 * Los retiros de una aplicación aplicada en `fecha`. Se guardan con ella para que cambiar el catálogo no cambie el pasado
 * (`diseno-ganaderia.md` §3.7 y §22.4: el caso de uso toma los días del producto; en la fase 2, los de su especie).
 */
export function retirosDeLaAplicacion(
  fecha: string,
  dias: DiasDeRetiro,
): { retiroDeLecheHasta: string | null; retiroDeCarneHasta: string | null } {
  return {
    retiroDeLecheHasta: fechaDeRetiro(fecha, dias.leche),
    retiroDeCarneHasta: fechaDeRetiro(fecha, dias.carne),
  };
}

/** El retiro que más dura entre varias aplicaciones vigentes; `null` si ninguna tiene retiro. */
export function retiroMasLargo(fechas: readonly (string | null)[]): string | null {
  let mayor: string | null = null;
  for (const fecha of fechas) if (fecha !== null && (mayor === null || fecha > mayor)) mayor = fecha;
  return mayor;
}

/** El animal sigue en retiro mientras `hoy` no pase de la fecha hasta la que dura (el último día todavía cuenta). */
export function estaEnRetiro(retiroHasta: string | null, hoy: string): boolean {
  return retiroHasta !== null && hoy <= retiroHasta;
}

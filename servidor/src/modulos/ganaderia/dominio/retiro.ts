import { sumarDias } from '../../core/calendario/dominio/fecha-iso.js';
import { RetiroSinConfirmar } from './errores-de-sanidad.js';
import { CATALOGO_DE_ESPECIES, type Especie } from './especies.js';

/** En estas especies los días del producto del catálogo valen; en las demás suelen ser de bovino. */
const CON_RETIRO_DE_CATALOGO: ReadonlySet<Especie> = new Set(['bovino', 'bubalino']);

/**
 * Fuera de bovinos y búfalos, quien aplica confirma los días de retiro de la etiqueta: los de carne y, si la especie se
 * ordeña, los de leche (se escribe 0 si no tiene).
 * @throws RetiroSinConfirmar si falta alguno.
 */
export function exigirRetiroConfirmado(
  especie: Especie,
  { leche, carne }: { leche: number | null; carne: number | null },
): void {
  if (CON_RETIRO_DE_CATALOGO.has(especie)) return;
  const { ordena, nombre } = CATALOGO_DE_ESPECIES[especie];
  if (carne !== null && (!ordena || leche !== null)) return;
  const cuales = ordena ? 'de carne y de leche' : 'de carne';
  throw new RetiroSinConfirmar(
    `En ${nombre} escriba los días de retiro ${cuales} que dice la etiqueta del producto (0 si no tiene).`,
  );
}

/** El retiro de leche solo existe en las especies que se ordeñan: el del catálogo suele ser de bovino. */
export const diasDeLecheDeLaEspecie = (especie: Especie, dias: number): number =>
  CATALOGO_DE_ESPECIES[especie].ordena ? dias : 0;

/** Los días de retiro ya resueltos de una aplicación: los del producto, o los que corrigió quien aplicó (la etiqueta manda). */
export interface DiasDeRetiro {
  leche: number;
  carne: number;
  /** Solo en aves; nulo si no se preguntó. */
  huevos?: number | null;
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
): { retiroDeLecheHasta: string | null; retiroDeCarneHasta: string | null; retiroDeHuevosHasta: string | null } {
  return {
    retiroDeLecheHasta: fechaDeRetiro(fecha, dias.leche),
    retiroDeCarneHasta: fechaDeRetiro(fecha, dias.carne),
    retiroDeHuevosHasta: fechaDeRetiro(fecha, dias.huevos ?? 0),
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

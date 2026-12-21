import type { ContextoDeEmbargos } from './contexto-de-embargos.js';
import type { DescuentoDeCalculo } from './entrada.js';
import { sumaDeLineas } from './lineas.js';
import type { LineaCalculada } from './salida.js';
import { diasDelPeriodo } from '../periodos-de-planilla.js';

/** Lo que ya se descontó antes (cuota laboral del IGSS e ISR) y lo que queda del devengado. */
export interface MargenDelRecibo {
  lineas: readonly LineaCalculada[];
  /** Lo que queda del devengado después del IGSS y del ISR. */
  disponible: number;
  /** Lo retenido por el IGSS y el ISR: la base embargable no lo incluye. */
  retenido: number;
  /** El salario ordinario de la persona no supera el mínimo: es inembargable salvo por alimentos (CT art. 96 a). */
  noSuperaElMinimo: boolean;
}

const POR_NATURALEZA = (lineas: readonly LineaCalculada[], ...naturalezas: string[]) =>
  sumaDeLineas(lineas, (linea) => linea.tipo === 'ingreso' && naturalezas.includes(linea.naturaleza));

/**
 * La base de un embargo (PE-3): lo salarial que el concepto marca como embargable, más la bonificación incentivo si la
 * orden la incluye, más aguinaldo y Bono 14 y la indemnización si la orden los alcanza (la indemnización, solo la de alimentos, PL-8f); menos el IGSS y
 * el ISR retenidos. Manda la orden: sin esas marcas, solo el salario.
 */
export function baseDelEmbargo(
  descuento: Pick<DescuentoDeCalculo, 'incluyeBonificacion' | 'alcanzaAguinaldoYBono14' | 'alcanzaIndemnizacion'>,
  margen: Pick<MargenDelRecibo, 'lineas' | 'retenido'>,
): number {
  const { lineas } = margen;
  let base = sumaDeLineas(lineas, (linea) => linea.tipo === 'ingreso' && linea.afectaciones.afectaBaseEmbargable);
  if (descuento.incluyeBonificacion) base += POR_NATURALEZA(lineas, 'bonificacion_incentivo');
  if (descuento.alcanzaAguinaldoYBono14) base += POR_NATURALEZA(lineas, 'aguinaldo', 'bono_14');
  if (descuento.alcanzaIndemnizacion) base += POR_NATURALEZA(lineas, 'indemnizacion');
  return Math.max(0, base - margen.retenido);
}

/** La base de lo que no es embargo pero se pide como porcentaje: solo lo salarial, sin lo que alcanza una orden. */
export const baseSalarialDe = (margen: Pick<MargenDelRecibo, 'lineas' | 'retenido'>): number =>
  baseDelEmbargo({ incluyeBonificacion: false, alcanzaAguinaldoYBono14: false, alcanzaIndemnizacion: false }, margen);

/** El mínimo del período (centavos): el salario mínimo diario por los días del período; 0 si no se conoce (no se adivina). */
export const pisoDelPeriodo = (contexto: ContextoDeEmbargos): number =>
  contexto.pisoFijo ?? (contexto.entrada.minimoDiario ?? 0) * diasDelPeriodo(contexto.entrada.periodo);

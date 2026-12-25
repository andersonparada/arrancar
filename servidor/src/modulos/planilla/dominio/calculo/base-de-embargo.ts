import type { ContextoDeEmbargos } from './contexto-de-embargos.js';
import type { DescuentoDeCalculo } from './entrada.js';
import { quedaFueraDeLosDescuentos } from './bases.js';
import { sumaDeLineas } from './lineas.js';
import { tomaIndemnizacion, type DatosDeLaOrden } from './orden-de-embargos.js';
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
  /** Al medir otra vez al pagar no quedan líneas: las bases son las que el recibo guardó. */
  basesGuardadas?: Readonly<Record<string, number>>;
}

const POR_NATURALEZA = (lineas: readonly LineaCalculada[], ...naturalezas: string[]) =>
  sumaDeLineas(lineas, (linea) => linea.tipo === 'ingreso' && naturalezas.includes(linea.naturaleza));

/** Lo que una orden (o la unión de varias) suma a lo salarial para formar su base. */
export interface MarcasDeLaBase {
  incluyeBonificacion: boolean;
  alcanzaAguinaldoYBono14: boolean;
  tomaIndemnizacion: boolean;
}

/** La orden vista por su base: qué suma a lo salarial. */
export type OrdenDeLaBase = DatosDeLaOrden &
  Pick<DescuentoDeCalculo, 'incluyeBonificacion' | 'alcanzaAguinaldoYBono14' | 'alcanzaIndemnizacion'>;

export const marcasDe = (orden: OrdenDeLaBase): MarcasDeLaBase => ({
  incluyeBonificacion: orden.incluyeBonificacion,
  alcanzaAguinaldoYBono14: orden.alcanzaAguinaldoYBono14,
  tomaIndemnizacion: tomaIndemnizacion(orden),
});

type MargenDeLaBase = Pick<MargenDelRecibo, 'lineas' | 'retenido' | 'basesGuardadas'>;

/** La llave con que la medición guarda cada base: `bonificacion,anual,indemnizacion`. */
export const llaveDeLaBase = (marcas: MarcasDeLaBase): string =>
  [marcas.incluyeBonificacion, marcas.alcanzaAguinaldoYBono14, marcas.tomaIndemnizacion].map(Number).join(',');

/** La base con esas marcas: lo salarial embargable más lo que alcanzan, menos el IGSS y el ISR retenidos. */
export function baseConMarcas(marcas: MarcasDeLaBase, margen: MargenDeLaBase): number {
  if (margen.basesGuardadas) return margen.basesGuardadas[llaveDeLaBase(marcas)] ?? 0;
  const lineas = margen.lineas.filter((linea) => !quedaFueraDeLosDescuentos(linea));
  let base = sumaDeLineas(lineas, (linea) => linea.tipo === 'ingreso' && linea.afectaciones.afectaBaseEmbargable);
  if (marcas.incluyeBonificacion) base += POR_NATURALEZA(lineas, 'bonificacion_incentivo');
  if (marcas.alcanzaAguinaldoYBono14) base += POR_NATURALEZA(lineas, 'aguinaldo', 'bono_14');
  if (marcas.tomaIndemnizacion) base += POR_NATURALEZA(lineas, 'indemnizacion');
  return Math.max(0, base - margen.retenido);
}

/**
 * La base de un embargo (PE-3): lo salarial que el concepto marca como embargable, más la bonificación incentivo si la
 * orden la incluye, más aguinaldo y Bono 14 y la indemnización si la orden los alcanza (la indemnización, solo con
 * alimentos vigentes, PL-8f); menos el IGSS y el ISR retenidos. Manda la orden: sin esas marcas, solo el salario.
 */
export const baseDelEmbargo = (orden: OrdenDeLaBase, margen: MargenDeLaBase): number =>
  baseConMarcas(marcasDe(orden), margen);

/** La base de lo que no es embargo pero se pide como porcentaje: solo lo salarial, sin lo que alcanza una orden. */
export const baseSalarialDe = (margen: MargenDeLaBase): number =>
  baseConMarcas({ incluyeBonificacion: false, alcanzaAguinaldoYBono14: false, tomaIndemnizacion: false }, margen);

/** El mínimo del período (centavos): el salario mínimo diario por los días del período; 0 si no se conoce (no se adivina). */
export const pisoDelPeriodo = (contexto: ContextoDeEmbargos): number =>
  contexto.pisoFijo ?? (contexto.entrada.minimoDiario ?? 0) * diasDelPeriodo(contexto.entrada.periodo);

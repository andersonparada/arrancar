import type { MargenDelRecibo } from './base-de-embargo.js';
import type { ContextoDeEmbargos } from './contexto-de-embargos.js';
import { porcentajeDe } from './dinero.js';

/**
 * Lo que puede retener en total un embargo común sobre su propia base (§23.3): su límite o, con alimentos, el adicional
 * con el tope total menos lo que ya llevan los alimentos; con la combinación `excluyentes`, nada. Con la lectura literal,
 * quien gana el mínimo o menos es inembargable salvo por alimentos (CT art. 96 a).
 */
export function capacidadDelComun(
  contexto: ContextoDeEmbargos,
  datos: { base: number; hayAlimentos: boolean; alimentos: number; margen: MargenDelRecibo },
): number {
  const { parametros, configuracion } = contexto.entrada;
  const { base, hayAlimentos, alimentos, margen } = datos;
  if (configuracion.embargos.base === 'literal' && margen.noSuperaElMinimo) return 0;
  if (!hayAlimentos) return porcentajeDe(base, parametros.embargoComunMaxPct);
  if (configuracion.embargos.combinacion === 'excluyentes') return 0;
  const adicional = porcentajeDe(base, parametros.embargoAdicionalConAlimentosPct);
  return Math.max(0, Math.min(adicional, porcentajeDe(base, parametros.embargoTotalMaxConAlimentosPct) - alimentos));
}

/** El tope de todas las órdenes de alimentos juntas sobre la base de una de ellas (CT art. 97). */
export const topeDeAlimentos = (contexto: ContextoDeEmbargos, base: number): number =>
  porcentajeDe(base, contexto.entrada.parametros.embargoAlimentosMaxPct);

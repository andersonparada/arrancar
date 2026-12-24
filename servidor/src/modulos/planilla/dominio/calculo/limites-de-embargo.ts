import { baseConMarcas, baseDelEmbargo, marcasDe, type MargenDelRecibo } from './base-de-embargo.js';
import type { ContextoDeEmbargos } from './contexto-de-embargos.js';
import { porcentajeDe } from './dinero.js';
import type { DescuentoDeCalculo } from './entrada.js';
import { tomadoDeLoQueAlcanza, unir, type Acumulado, type Suma } from './retenido-acumulado.js';

/** La orden que se mide, lo que ya retuvieron las anteriores y el margen del recibo. */
export interface MedicionDeLaOrden {
  orden: DescuentoDeCalculo;
  acumulado: Acumulado;
  margen: MargenDelRecibo;
}

/** La unión de lo que alcanzan la orden y las que ya retuvieron, como si fuera una sola. */
function unionCon(orden: DescuentoDeCalculo, suma: Suma) {
  const marcas = marcasDe(orden);
  return {
    incluyeBonificacion: marcas.incluyeBonificacion || suma.incluyeBonificacion,
    alcanzaAguinaldoYBono14: marcas.alcanzaAguinaldoYBono14 || suma.alcanzaAguinaldoYBono14,
    tomaIndemnizacion: marcas.tomaIndemnizacion || suma.tomaIndemnizacion,
  };
}

/**
 * Lo que la orden todavía puede tomar bajo un porcentaje de la ley: el **menor** de dos límites. El propio es el porcentaje
 * sobre su base menos lo que las anteriores tomaron de las fuentes que ella también alcanza; el conjunto, el porcentaje sobre
 * la unión de lo que alcanzan ella y las que ya retuvieron, menos todo lo que estas retuvieron (PL-8f, CT art. 97). En el
 * recibo ordinario no hay reparto por fuente y los dos dan lo mismo que el porcentaje menos lo ya retenido. Puede ser
 * negativo si lo anterior (fijado a mano) ya pasó del tope.
 */
function restoDelPorcentaje(porcentaje: string, { orden, margen }: MedicionDeLaOrden, suma: Suma): number {
  const propio = porcentajeDe(baseDelEmbargo(orden, margen), porcentaje);
  const union = baseConMarcas(unionCon(orden, suma), margen);
  return Math.min(propio - tomadoDeLoQueAlcanza(suma, orden), porcentajeDe(union, porcentaje) - suma.total);
}

/** Lo que una orden de alimentos todavía puede tomar: entre todas no pasan del porcentaje de alimentos (CT art. 97). */
export const restoDeAlimentos = (contexto: ContextoDeEmbargos, medicion: MedicionDeLaOrden): number =>
  restoDelPorcentaje(contexto.entrada.parametros.embargoAlimentosMaxPct, medicion, medicion.acumulado.alimentos);

/**
 * Lo que un embargo común todavía puede tomar (§23.3): su límite entre los comunes o, con alimentos, el adicional entre los
 * comunes y el tope total contando los alimentos; con la combinación `excluyentes`, nada. Con la lectura literal, quien gana
 * el mínimo o menos es inembargable salvo por alimentos (CT art. 96 a).
 */
export function restoDelComun(
  contexto: ContextoDeEmbargos,
  medicion: MedicionDeLaOrden & { hayAlimentos: boolean },
): number {
  const { parametros, configuracion } = contexto.entrada;
  if (configuracion.embargos.base === 'literal' && medicion.margen.noSuperaElMinimo) return 0;
  const { alimentos, comunes } = medicion.acumulado;
  if (!medicion.hayAlimentos) return restoDelPorcentaje(parametros.embargoComunMaxPct, medicion, comunes);
  if (configuracion.embargos.combinacion === 'excluyentes') return 0;
  return Math.min(
    restoDelPorcentaje(parametros.embargoAdicionalConAlimentosPct, medicion, comunes),
    restoDelPorcentaje(parametros.embargoTotalMaxConAlimentosPct, medicion, unir(alimentos, comunes)),
  );
}

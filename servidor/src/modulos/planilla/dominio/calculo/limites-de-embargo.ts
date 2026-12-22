import { baseConMarcas, baseDelEmbargo, marcasDe, type MargenDelRecibo } from './base-de-embargo.js';
import type { ContextoDeEmbargos } from './contexto-de-embargos.js';
import { porcentajeDe } from './dinero.js';
import type { DescuentoDeCalculo } from './entrada.js';
import { esAlimentosVigentes, tomaIndemnizacion } from './orden-de-embargos.js';
import type { RepartoPorFuente } from './salida.js';

/** Lo que una orden anterior ya retuvo y, en el finiquito, de qué fuentes lo tomó (sin reparto en el recibo ordinario). */
export interface RetencionPrevia {
  descuento: DescuentoDeCalculo;
  monto: number;
  reparto: RepartoPorFuente | null;
}

/** La orden que se mide, lo que ya retuvieron las anteriores y el margen del recibo. */
export interface MedicionDeLaOrden {
  orden: DescuentoDeCalculo;
  previas: readonly RetencionPrevia[];
  margen: MargenDelRecibo;
}

/** Lo que `previa` tomó de las fuentes que la orden también alcanza. */
function tomadoDeLoQueAlcanza({ monto, reparto }: RetencionPrevia, orden: DescuentoDeCalculo): number {
  if (reparto === null) return monto;
  const anual = orden.alcanzaAguinaldoYBono14 ? reparto.aguinaldo + reparto.bono14 : 0;
  return reparto.salarial + anual + (tomaIndemnizacion(orden) ? reparto.indemnizacion : 0);
}

/** La unión de lo que alcanzan varias órdenes, como si fuera una sola. */
const unionDe = (ordenes: readonly DescuentoDeCalculo[]) => {
  const marcas = ordenes.map(marcasDe);
  return {
    incluyeBonificacion: marcas.some((orden) => orden.incluyeBonificacion),
    alcanzaAguinaldoYBono14: marcas.some((orden) => orden.alcanzaAguinaldoYBono14),
    tomaIndemnizacion: marcas.some((orden) => orden.tomaIndemnizacion),
  };
};

/**
 * Lo que la orden todavía puede tomar bajo un porcentaje de la ley: el **menor** de dos límites. El propio es el porcentaje
 * sobre su base menos lo que las anteriores tomaron de las fuentes que ella también alcanza; el conjunto, el porcentaje sobre
 * la unión de lo que alcanzan ella y las que ya retuvieron, menos todo lo que estas retuvieron (PL-8f, CT art. 97). En el
 * recibo ordinario no hay reparto por fuente y los dos dan lo mismo que el porcentaje menos lo ya retenido. Puede ser
 * negativo si lo anterior (fijado a mano) ya pasó del tope.
 */
function restoDelPorcentaje(porcentaje: string, { orden, previas, margen }: MedicionDeLaOrden): number {
  const retuvieron = previas.filter(({ monto }) => monto > 0);
  const tomado = (de: (previa: RetencionPrevia) => number) => retuvieron.reduce((suma, p) => suma + de(p), 0);
  const propio = porcentajeDe(baseDelEmbargo(orden, margen), porcentaje);
  const union = baseConMarcas(unionDe([orden, ...retuvieron.map((previa) => previa.descuento)]), margen);
  return Math.min(
    propio - tomado((previa) => tomadoDeLoQueAlcanza(previa, orden)),
    porcentajeDe(union, porcentaje) - tomado((previa) => previa.monto),
  );
}

/** Solo las órdenes comunes (o las de alimentos sin antigüedad) entre las previas. */
const deLaClase = (previas: readonly RetencionPrevia[], alimentos: boolean): RetencionPrevia[] =>
  previas.filter(({ descuento }) => esAlimentosVigentes(descuento) === alimentos);

/** Lo que una orden de alimentos todavía puede tomar: entre todas no pasan del porcentaje de alimentos (CT art. 97). */
export const restoDeAlimentos = (contexto: ContextoDeEmbargos, medicion: MedicionDeLaOrden): number =>
  restoDelPorcentaje(contexto.entrada.parametros.embargoAlimentosMaxPct, {
    ...medicion,
    previas: deLaClase(medicion.previas, true),
  });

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
  const comunes = { ...medicion, previas: deLaClase(medicion.previas, false) };
  if (!medicion.hayAlimentos) return restoDelPorcentaje(parametros.embargoComunMaxPct, comunes);
  if (configuracion.embargos.combinacion === 'excluyentes') return 0;
  return Math.min(
    restoDelPorcentaje(parametros.embargoAdicionalConAlimentosPct, comunes),
    restoDelPorcentaje(parametros.embargoTotalMaxConAlimentosPct, medicion),
  );
}

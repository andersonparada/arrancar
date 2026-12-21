import { exigirQueCuadra } from './cuadre-de-la-liquidacion.js';
import { CostoConjuntoNoCuadra } from './errores-de-liquidacion.js';
import type { PapelDeProducto } from './productos-de-cultivo.js';
import { conPreciosCompletos, type PrecioUsado, type PreciosParaRepartir } from './precios-para-repartir.js';
import { asignarConTope } from './reparto-proporcional.js';

/** Un renglón de una cosecha vigente del ciclo, con lo que el cierre necesita para liquidarlo (todo en centavos). */
export interface RenglonDeCierre {
  renglonId: string;
  cosechaId: string;
  documentoDeInventarioId: string;
  movimientoId: string;
  articuloId: string;
  articuloNombre: string;
  papel: PapelDeProducto;
  /** Cantidad en la unidad base, en diezmilésimas (cuatro decimales). */
  cantidadEnDiezmilesimas: number;
  /** Cantidad por precio de referencia copiados al cosechar; nulo si el producto no tenía precio. */
  valorDeReferenciaCentavos: number | null;
  /** Costos de venta estimados en centésimas de por ciento (12.50 % = 1250); nulo si no se anotaron. */
  costosDeVentaCentesimas: number | null;
  costoProvisionalCentavos: number;
}

export type { PrecioUsado, PreciosParaRepartir } from './precios-para-repartir.js';

/** Lo que el cierre le corrige al costo con que entró un renglón de principal o coproducto. */
export interface AjusteDeRenglon {
  renglon: RenglonDeCierre;
  costoFinalCentavos: number;
  /** Con signo: el costo final menos el provisional. */
  ajusteCentavos: number;
}

export interface LiquidacionDelCierre {
  /** Costo real menos lo provisional ya cosechado (todos los renglones) y menos las pérdidas; es el saldo del ciclo. */
  diferenciaCentavos: number;
  /** Lo que se reparte entre los principales y coproductos: costo real − pérdidas − valor neto realizable al cosechar de los subproductos. */
  costoConjuntoCentavos: number;
  ajustes: AjusteDeRenglon[];
  /** Con signo: lo que va a Inventarios, la suma de los ajustes. */
  ajustadoCentavos: number;
  /** Lo que no cabe en el valor neto realizable de las entradas: sale del ciclo como `deterioro_del_ciclo` (NIIF Pymes 27.2). */
  deterioroCentavos: number;
  /** Los precios que no venían copiados y se tomaron de la finca o del catálogo para repartir. */
  preciosUsados: PrecioUsado[];
}

const suma = (valores: readonly number[]): number => valores.reduce((total, valor) => total + valor, 0);

/** Lo más que puede costar un renglón: su valor de referencia menos los costos de venta (valor neto realizable). */
function topeDe(renglon: RenglonDeCierre): number {
  const { valorDeReferenciaCentavos: valor, costosDeVentaCentesimas } = renglon;
  if (valor === null) return Number.POSITIVE_INFINITY;
  return valor - Math.round((valor * (costosDeVentaCentesimas ?? 0)) / 10000);
}

/** Los índices de los renglones de cada artículo, en el orden en que aparecen. */
function indicesPorArticulo(conjunto: readonly RenglonDeCierre[]): number[][] {
  const grupos = new Map<string, number[]>();
  conjunto.forEach((renglon, indice) =>
    grupos.set(renglon.articuloId, [...(grupos.get(renglon.articuloId) ?? []), indice]),
  );
  return [...grupos.values()];
}

const deLosIndices = <T>(valores: readonly T[], indices: readonly number[]): T[] =>
  indices.map((indice) => valores[indice] as T);

/**
 * Dos niveles (NIIF 13.10): entre artículos por la suma de cantidad × precio, y dentro de cada artículo por cantidad. El tope
 * del valor neto realizable se aplica renglón por renglón (NIIF Pymes 27.3: partida por partida o agrupando partidas
 * similares): cuando un renglón llega a su tope, el sobrante pasa a otros renglones del mismo artículo, así que sus unidades
 * pueden quedar con costos unitarios distintos y luego Inventarios promedia el costo al recibir. Con un solo artículo basta
 * la cantidad.
 */
function repartirEnDosNiveles(total: number, conjunto: readonly RenglonDeCierre[]) {
  const topes = conjunto.map(topeDe);
  const cantidades = conjunto.map((renglon) => renglon.cantidadEnDiezmilesimas);
  const llaves = conjunto.map((renglon) => renglon.renglonId);
  const grupos = indicesPorArticulo(conjunto);
  const primero =
    grupos.length === 1 ? { partes: [total], sobrante: 0 } : repartirEntreArticulos(total, conjunto, grupos);
  const partes = conjunto.map(() => 0);
  let sobrante = primero.sobrante;
  grupos.forEach((indices, orden) => {
    const dentro = asignarConTope(primero.partes[orden] ?? 0, {
      pesos: deLosIndices(cantidades, indices),
      topes: deLosIndices(topes, indices),
      llaves: deLosIndices(llaves, indices),
    });
    indices.forEach((indice, lugar) => (partes[indice] = dentro.partes[lugar] ?? 0));
    sobrante += dentro.sobrante;
  });
  return { partes, sobrante };
}

function repartirEntreArticulos(total: number, conjunto: readonly RenglonDeCierre[], grupos: readonly number[][]) {
  const valores = conjunto.map((renglon) => renglon.valorDeReferenciaCentavos ?? 0);
  const topes = conjunto.map(topeDe);
  const pesos = grupos.map((indices) => suma(deLosIndices(valores, indices)));
  return asignarConTope(total, {
    pesos,
    topes: grupos.map((indices) => suma(deLosIndices(topes, indices))),
    llaves: grupos.map((indices) => conjunto[indices[0] ?? 0]?.articuloId ?? ''),
  });
}

/**
 * Lo que se reparte entre los principales y coproductos: costo real − pérdidas − el costo provisional de los subproductos, que
 * es su valor neto realizable al cosechar (cantidad × precio de referencia − costos de venta; NIIF Pymes 13.10), no lo que costaron.
 * @throws CostoConjuntoNoCuadra si da negativo: no se recorta en silencio (NIIF para las Pymes 13.10).
 */
function costoDelConjunto(entrada: EntradaDeLiquidacion) {
  const subproductos = entrada.renglones.filter((renglon) => renglon.papel === 'subproducto');
  const delSubproducto = suma(subproductos.map((renglon) => renglon.costoProvisionalCentavos));
  const costo = entrada.costoRealCentavos - entrada.perdidasCentavos - delSubproducto;
  if (costo < 0) throw new CostoConjuntoNoCuadra();
  return costo;
}

interface EntradaDeLiquidacion {
  costoRealCentavos: number;
  perdidasCentavos: number;
  renglones: readonly RenglonDeCierre[];
  precios?: PreciosParaRepartir;
}

/** Sin cantidades en el conjunto no hay a quién repartir: la diferencia positiva es deterioro. */
const sinCantidades = (
  base: Pick<LiquidacionDelCierre, 'diferenciaCentavos' | 'costoConjuntoCentavos' | 'preciosUsados'>,
) =>
  exigirQueCuadra({
    ...base,
    ajustes: [],
    ajustadoCentavos: 0,
    deterioroCentavos: Math.max(0, base.diferenciaCentavos),
  });

const SIN_PRECIOS: PreciosParaRepartir = { anotados: new Map(), catalogo: new Map() };

/**
 * La liquidación del cierre (`diseno-cultivos.md` §3.6 y las respuestas del 2026-12-15): el costo conjunto final es el
 * costo real menos las pérdidas y menos el valor neto realizable al cosechar de los subproductos; se reparte en dos niveles entre las entradas de
 * principal y coproductos, sin pasar del valor neto realizable de cada una. Lo que no cabe es deterioro del ciclo y lo
 * que queda por debajo del costo provisional es una rebaja. Los subproductos no se tocan.
 * @throws PrecioParaRepartirFaltante si hay varios artículos y a alguno le falta el precio.
 * @throws CostoConjuntoNoCuadra si el costo conjunto da negativo o lo ajustado más el deterioro no es el saldo.
 */
export function liquidarCierre(entrada: EntradaDeLiquidacion): LiquidacionDelCierre {
  const { costoRealCentavos, perdidasCentavos, renglones, precios = SIN_PRECIOS } = entrada;
  const provisional = suma(renglones.map((renglon) => renglon.costoProvisionalCentavos));
  const diferenciaCentavos = costoRealCentavos - provisional - perdidasCentavos;
  const costoConjuntoCentavos = costoDelConjunto(entrada);
  const delConjunto = renglones.filter((renglon) => renglon.papel !== 'subproducto');
  const base = { diferenciaCentavos, costoConjuntoCentavos, preciosUsados: [] as PrecioUsado[] };
  if (suma(delConjunto.map((r) => r.cantidadEnDiezmilesimas)) === 0) return sinCantidades(base);
  const varios = indicesPorArticulo(delConjunto).length > 1;
  const { renglones: conjunto, usados } = varios
    ? conPreciosCompletos(delConjunto, precios)
    : { renglones: delConjunto, usados: [] };
  const { partes, sobrante } = repartirEnDosNiveles(costoConjuntoCentavos, conjunto);
  const ajustes = conjunto.map((renglon, indice) => {
    const costoFinalCentavos = partes[indice] ?? 0;
    return { renglon, costoFinalCentavos, ajusteCentavos: costoFinalCentavos - renglon.costoProvisionalCentavos };
  });
  const ajustadoCentavos = suma(ajustes.map((ajuste) => ajuste.ajusteCentavos));
  return exigirQueCuadra({ ...base, preciosUsados: usados, ajustes, ajustadoCentavos, deterioroCentavos: sobrante });
}

import { PrecioParaRepartirFaltante } from './errores-de-cierres.js';
import { exigirQueCuadra } from './cuadre-de-la-liquidacion.js';
import { CostoConjuntoNoCuadra } from './errores-de-liquidacion.js';
import type { PapelDeProducto } from './productos-de-cultivo.js';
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

/** Precios por unidad base en millonésimas de quetzal, por artículo, para los artículos a los que el corte no copió precio. */
export interface PreciosParaRepartir {
  /** El precio en finca que anotó quien cierra. */
  anotados: ReadonlyMap<string, number>;
  /** El precio vigente del catálogo de productos del cultivo a la fecha del cierre. */
  catalogo: ReadonlyMap<string, number>;
}

export interface PrecioUsado {
  articuloId: string;
  articuloNombre: string;
  origen: 'anotado' | 'catalogo';
  precioEnMillonesimas: number;
}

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
  /** Lo que se reparte entre los principales y coproductos: costo real − pérdidas − costo de los subproductos. */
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

/** cantidad (diezmilésimas) × precio (millonésimas) en centavos, con enteros y la mitad hacia arriba. */
function valorEnCentavos(cantidadEnDiezmilesimas: number, precioEnMillonesimas: number): number {
  const bruto = BigInt(cantidadEnDiezmilesimas) * BigInt(precioEnMillonesimas);
  return Number((bruto + 50_000_000n) / 100_000_000n);
}

/**
 * Con varios artículos, el que no trae precio en algún corte lo toma del precio en finca anotado o del catálogo; sin
 * ninguno de los dos se rechaza el cierre (NIIF para las Pymes 13.10).
 * @throws PrecioParaRepartirFaltante si no hay de dónde sacar el precio.
 */
function conPreciosCompletos(
  conjunto: readonly RenglonDeCierre[],
  precios: PreciosParaRepartir,
): { renglones: RenglonDeCierre[]; usados: PrecioUsado[] } {
  const usados = new Map<string, PrecioUsado>();
  const renglones = conjunto.map((renglon) => {
    if (renglon.valorDeReferenciaCentavos !== null) return renglon;
    const { articuloId, articuloNombre } = renglon;
    const anotado = precios.anotados.get(articuloId);
    const precioEnMillonesimas = anotado ?? precios.catalogo.get(articuloId);
    if (precioEnMillonesimas === undefined)
      throw new PrecioParaRepartirFaltante({ articuloId, nombre: articuloNombre });
    const origen = anotado === undefined ? 'catalogo' : 'anotado';
    usados.set(articuloId, { articuloId, articuloNombre, origen, precioEnMillonesimas });
    const valorDeReferenciaCentavos = valorEnCentavos(renglon.cantidadEnDiezmilesimas, precioEnMillonesimas);
    return { ...renglon, valorDeReferenciaCentavos };
  });
  return { renglones, usados: [...usados.values()] };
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
 * Dos niveles (NIIF 13.10): entre artículos por la suma de cantidad × precio, y dentro de cada artículo por cantidad, para
 * que todas sus unidades del ciclo queden con el mismo costo unitario. Con un solo artículo basta la cantidad.
 */
function repartirEnDosNiveles(total: number, conjunto: readonly RenglonDeCierre[]) {
  const topes = conjunto.map(topeDe);
  const cantidades = conjunto.map((renglon) => renglon.cantidadEnDiezmilesimas);
  const grupos = indicesPorArticulo(conjunto);
  const primero =
    grupos.length === 1 ? { partes: [total], sobrante: 0 } : repartirEntreArticulos(total, conjunto, grupos);
  const partes = conjunto.map(() => 0);
  let sobrante = primero.sobrante;
  grupos.forEach((indices, orden) => {
    const dentro = asignarConTope(
      primero.partes[orden] ?? 0,
      deLosIndices(cantidades, indices),
      deLosIndices(topes, indices),
    );
    indices.forEach((indice, lugar) => (partes[indice] = dentro.partes[lugar] ?? 0));
    sobrante += dentro.sobrante;
  });
  return { partes, sobrante };
}

function repartirEntreArticulos(total: number, conjunto: readonly RenglonDeCierre[], grupos: readonly number[][]) {
  const valores = conjunto.map((renglon) => renglon.valorDeReferenciaCentavos ?? 0);
  const topes = conjunto.map(topeDe);
  const pesos = grupos.map((indices) => suma(deLosIndices(valores, indices)));
  return asignarConTope(
    total,
    pesos,
    grupos.map((indices) => suma(deLosIndices(topes, indices))),
  );
}

/**
 * Lo que se reparte entre los principales y coproductos: costo real − pérdidas − lo que costaron los subproductos.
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

const SIN_PRECIOS: PreciosParaRepartir = { anotados: new Map(), catalogo: new Map() };

/**
 * La liquidación del cierre (`diseno-cultivos.md` §3.6 y las respuestas del 2026-12-15): el costo conjunto final es el
 * costo real menos las pérdidas y menos lo que costaron los subproductos; se reparte en dos niveles entre las entradas de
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
  if (suma(delConjunto.map((r) => r.cantidadEnDiezmilesimas)) === 0)
    return exigirQueCuadra({
      ...base,
      ajustes: [],
      ajustadoCentavos: 0,
      deterioroCentavos: Math.max(0, diferenciaCentavos),
    });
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

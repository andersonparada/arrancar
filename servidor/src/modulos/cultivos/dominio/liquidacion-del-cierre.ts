import type { PapelDeProducto } from './productos-de-cultivo.js';

/** Un renglón de una cosecha vigente del ciclo, con lo que el cierre necesita para liquidarlo (todo en centavos). */
export interface RenglonDeCierre {
  renglonId: string;
  cosechaId: string;
  documentoDeInventarioId: string;
  movimientoId: string;
  papel: PapelDeProducto;
  /** Cantidad por precio de referencia copiados al cosechar; nulo si el producto no tenía precio. */
  valorDeReferenciaCentavos: number | null;
  /** Costos de venta estimados en centésimas de por ciento (12.50 % = 1250); nulo si no se anotaron. */
  costosDeVentaCentesimas: number | null;
  costoProvisionalCentavos: number;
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
  /** Lo que no se pudo cargar a las entradas sin pasar de su valor neto realizable («Deterioro posible», NIIF Pymes 27). */
  deterioroCentavos: number;
}

const suma = (valores: readonly number[]): number => valores.reduce((total, valor) => total + valor, 0);

/** Reparte `total` en proporción a los pesos; el resto de centavos va a los mayores residuos (el primero gana el empate). */
export function repartirEnProporcion(total: number, pesos: readonly number[]): number[] {
  const suma = pesos.reduce((acumulado, peso) => acumulado + BigInt(peso), 0n);
  if (suma === 0n) return pesos.map(() => 0);
  const bruto = pesos.map((peso) => BigInt(total) * BigInt(peso));
  const partes = bruto.map((valor) => valor / suma);
  const faltante = total - Number(partes.reduce((acumulado, parte) => acumulado + parte, 0n));
  const porResiduo = bruto
    .map((valor, indice) => ({ indice, residuo: valor % suma }))
    .sort((a, b) => (a.residuo === b.residuo ? a.indice - b.indice : a.residuo > b.residuo ? -1 : 1));
  const repartidas = partes.map(Number);
  for (const { indice } of porResiduo.slice(0, faltante)) repartidas[indice] = (repartidas[indice] ?? 0) + 1;
  return repartidas;
}

/** Lo más que puede llegar a costar un renglón: su valor de referencia menos los costos de venta, sin bajar de su costo provisional. */
function topeDe(renglon: RenglonDeCierre): number {
  const { valorDeReferenciaCentavos: valor, costosDeVentaCentesimas, costoProvisionalCentavos } = renglon;
  if (valor === null) return Number.POSITIVE_INFINITY;
  const neto = valor - Math.round((valor * (costosDeVentaCentesimas ?? 0)) / 10000);
  return Math.max(neto, costoProvisionalCentavos);
}

/** Por su valor de referencia; si a alguno le falta el precio, por el costo con que entró. */
function pesosDe(conjunto: readonly RenglonDeCierre[]): number[] {
  const valores = conjunto.map((renglon) => renglon.valorDeReferenciaCentavos);
  if (valores.every((valor): valor is number => valor !== null && valor > 0)) return valores;
  return conjunto.map((renglon) => renglon.costoProvisionalCentavos);
}

/** Reparte por peso sin pasar de cada tope; lo que sobra de un renglón topado pasa a los que aún tienen lugar. */
function asignarConTope(total: number, pesos: readonly number[], topes: readonly number[]) {
  const partes = pesos.map(() => 0);
  let porAsignar = total;
  let libres = pesos.flatMap((peso, indice) => (peso > 0 ? [indice] : []));
  while (porAsignar > 0 && libres.length > 0) {
    const reparto = repartirEnProporcion(
      porAsignar,
      libres.map((indice) => pesos[indice] ?? 0),
    );
    let usado = 0;
    libres.forEach((indice, orden) => {
      const parte = Math.min(reparto[orden] ?? 0, (topes[indice] ?? 0) - (partes[indice] ?? 0));
      partes[indice] = (partes[indice] ?? 0) + parte;
      usado += parte;
    });
    if (usado === 0) break;
    porAsignar -= usado;
    libres = libres.filter((indice) => (partes[indice] ?? 0) < (topes[indice] ?? 0));
  }
  return { partes, sobrante: porAsignar };
}

/** Lo que se reparte entre los principales y coproductos: costo real − pérdidas − lo que costaron los subproductos. */
function costoDelConjunto(entrada: {
  costoRealCentavos: number;
  perdidasCentavos: number;
  renglones: readonly RenglonDeCierre[];
}) {
  const subproductos = entrada.renglones.filter((renglon) => renglon.papel === 'subproducto');
  const delSubproducto = suma(subproductos.map((renglon) => renglon.costoProvisionalCentavos));
  return Math.max(0, entrada.costoRealCentavos - entrada.perdidasCentavos - delSubproducto);
}

/**
 * La liquidación del cierre (`diseno-cultivos.md` §3.6 y la respuesta del 2026-12-15 al punto 8 de CU-7): el costo
 * conjunto final es el costo real menos las pérdidas y menos lo que costaron los subproductos; se reparte entre todas las
 * entradas de principal y coproductos por su valor de referencia copiado (no por el costo con que entraron), sin pasar del
 * valor neto realizable de cada una, y lo que no cabe es deterioro posible. Los subproductos no se tocan.
 */
export function liquidarCierre(entrada: {
  costoRealCentavos: number;
  perdidasCentavos: number;
  renglones: readonly RenglonDeCierre[];
}): LiquidacionDelCierre {
  const { costoRealCentavos, perdidasCentavos, renglones } = entrada;
  const provisional = suma(renglones.map((renglon) => renglon.costoProvisionalCentavos));
  const diferenciaCentavos = costoRealCentavos - provisional - perdidasCentavos;
  const costoConjuntoCentavos = costoDelConjunto(entrada);
  const conjunto = renglones.filter((renglon) => renglon.papel !== 'subproducto');
  const pesos = pesosDe(conjunto);
  const base = { diferenciaCentavos, costoConjuntoCentavos };
  if (suma(pesos) === 0)
    return { ...base, ajustes: [], ajustadoCentavos: 0, deterioroCentavos: Math.max(0, diferenciaCentavos) };
  const { partes, sobrante } = asignarConTope(costoConjuntoCentavos, pesos, conjunto.map(topeDe));
  const ajustes = conjunto.map((renglon, indice) => {
    const costoFinalCentavos = partes[indice] ?? 0;
    return { renglon, costoFinalCentavos, ajusteCentavos: costoFinalCentavos - renglon.costoProvisionalCentavos };
  });
  const ajustadoCentavos = suma(ajustes.map((ajuste) => ajuste.ajusteCentavos));
  return { ...base, ajustes, ajustadoCentavos, deterioroCentavos: sobrante };
}

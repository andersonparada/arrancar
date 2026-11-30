import type { TipoDeCambio } from '../../core/compartido/dominio/tipo-de-cambio.js';
import type { LineaEscrita } from './calculo-de-linea.js';

/** Los 8 decimales con que viaja el tipo de cambio (`TipoDeCambio.escalado`). */
const FACTOR = 10n ** 8n;

interface Parte {
  indice: number;
  piso: bigint;
  resto: bigint;
}

/**
 * Convierte montos en centavos de una moneda extranjera a centavos de quetzal repartiendo por el **mayor residuo**: la
 * suma de lo convertido es exactamente `aQuetzales(Σ montos)`. Cada parte recibe su piso y los centavos que faltan
 * van a las de mayor fracción (a igualdad, a la primera).
 */
export function convertirRepartiendo(montos: readonly number[], tipo: TipoDeCambio): number[] {
  const partes: Parte[] = montos.map((monto, indice) => {
    const exacto = BigInt(monto) * tipo.escalado;
    return { indice, piso: exacto / FACTOR, resto: exacto % FACTOR };
  });
  const objetivo = BigInt(tipo.aQuetzales(montos.reduce((suma, monto) => suma + monto, 0)));
  const faltan = Number(objetivo - partes.reduce((suma, parte) => suma + parte.piso, 0n));
  const conCentavoExtra = new Set(
    [...partes]
      .sort((a, b) => (a.resto === b.resto ? a.indice - b.indice : a.resto > b.resto ? -1 : 1))
      .slice(0, faltan)
      .map((parte) => parte.indice),
  );
  return partes.map((parte) => Number(parte.piso) + (conCentavoExtra.has(parte.indice) ? 1 : 0));
}

/** Como `convertirRepartiendo`, pero deja en `null` los montos que no vienen (solo reparte entre los que sí). */
function convertirOpcionales(montos: readonly (number | null | undefined)[], tipo: TipoDeCambio): (number | null)[] {
  const presentes = montos.flatMap((monto) => (monto === null || monto === undefined ? [] : [monto]));
  const convertidos = convertirRepartiendo(presentes, tipo);
  let siguiente = 0;
  return montos.map((monto) => (monto === null || monto === undefined ? null : (convertidos[siguiente++] ?? null)));
}

/** Cada monto de las líneas convertido por separado, repartiendo por mayor residuo. */
function convertirCampos(lineas: readonly LineaEscrita[], tipo: TipoDeCambio) {
  return {
    totales: convertirRepartiendo(
      lineas.map((linea) => linea.total),
      tipo,
    ),
    exentos: convertirRepartiendo(
      lineas.map((linea) => linea.exento),
      tipo,
    ),
    otros: convertirRepartiendo(
      lineas.map((linea) => linea.otrosImpuestos ?? 0),
      tipo,
    ),
    idps: convertirOpcionales(
      lineas.map((linea) => linea.idp),
      tipo,
    ),
  };
}

/**
 * Pasa las líneas que escribió el usuario (en la moneda de la factura) a quetzales, antes del cálculo fiscal de
 * siempre: el total, lo exento, los otros impuestos y el IDP escrito se reparten cada uno por mayor residuo, y lo exento, los otros
 * impuestos y el IDP no pasan de lo que queda del total convertido de su línea (el redondeo por separado podría pasarlo). Las líneas
 * con combustible no se convierten (el documento extranjero no lleva combustible).
 */
export function convertirLineasAQuetzales(lineas: readonly LineaEscrita[], tipo: TipoDeCambio): LineaEscrita[] {
  const convertidos = convertirCampos(lineas, tipo);
  return lineas.map((linea, indice) =>
    conTopeEnElTotal({
      ...linea,
      total: convertidos.totales[indice] ?? 0,
      exento: convertidos.exentos[indice] ?? 0,
      otrosImpuestos: convertidos.otros[indice] ?? 0,
      idp: convertidos.idps[indice] ?? null,
    }),
  );
}

/** Lo exento, los otros impuestos y el IDP, en ese orden, no pasan de lo que queda del total de la línea. */
function conTopeEnElTotal(linea: LineaEscrita & { exento: number; otrosImpuestos: number }): LineaEscrita {
  const exento = Math.min(linea.exento, linea.total);
  const otrosImpuestos = Math.min(linea.otrosImpuestos, linea.total - exento);
  const idp = linea.idp ?? null;
  return {
    ...linea,
    exento,
    otrosImpuestos,
    idp: idp === null ? null : Math.min(idp, linea.total - exento - otrosImpuestos),
  };
}

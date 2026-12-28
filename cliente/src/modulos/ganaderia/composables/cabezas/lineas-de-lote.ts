import { cabezasEscritas } from './lotes-por-cabezas';

/** Qué sale o entra en un documento (venta o compra) de cabezas: el lote, qué son y cuántas. */
export interface LineaDeLote {
  clave: number;
  loteId: string | null;
  categoria: string | null;
  cabezas: string;
}

let siguiente = 0;

export const lineaNueva = (loteId: string | null = null, categoria: string | null = null): LineaDeLote => ({
  clave: ++siguiente,
  loteId,
  categoria,
  cabezas: '',
});

/** Lo primero que falta en las líneas; `null` si están bien. */
export function errorDeLineas(lineas: readonly LineaDeLote[]): string | null {
  const llaves = lineas.map((l) => `${l.loteId}|${l.categoria}`);
  const casos: [boolean, string][] = [
    [!lineas.length, 'Agregue al menos un renglón.'],
    [lineas.some((l) => !l.loteId), 'Elija el lote de cada renglón.'],
    [lineas.some((l) => !l.categoria), 'Elija qué son en cada renglón.'],
    [lineas.some((l) => !cabezasEscritas(l.cabezas)), 'Escriba cuántas cabezas lleva cada renglón.'],
    [new Set(llaves).size !== llaves.length, 'Hay dos renglones del mismo lote y categoría: súmelos en uno.'],
  ];
  return casos.find(([falla]) => falla)?.[1] ?? null;
}

/**
 * Si el renglón saca más de lo que hoy queda de esa categoría en el lote, dicho con la cifra; vacío si no, o si todavía
 * no se sabe cuántas quedan.
 */
export function excesoDeLinea(linea: LineaDeLote, saldos: readonly { categoria: string; cabezas: number }[]): string {
  const cabezas = cabezasEscritas(linea.cabezas);
  if (!linea.categoria || !cabezas || !saldos.length) return '';
  const quedan = saldos.find((saldo) => saldo.categoria === linea.categoria)?.cabezas ?? 0;
  if (cabezas <= quedan) return '';
  return `Hoy quedan ${quedan} de esa categoría en el lote: no pueden salir ${cabezas}.`;
}

export const datosDeLineasDeLote = (lineas: readonly LineaDeLote[]) =>
  lineas.map((linea) => ({
    loteId: linea.loteId ?? '',
    categoria: linea.categoria ?? '',
    cabezas: cabezasEscritas(linea.cabezas) ?? 0,
  }));

export const totalDeLineas = (lineas: readonly LineaDeLote[]): number =>
  lineas.reduce((suma, linea) => suma + (cabezasEscritas(linea.cabezas) ?? 0), 0);

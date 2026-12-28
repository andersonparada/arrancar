import { MortalidadPideCausa } from './errores-de-movimientos.js';
import type { Especie } from './especies.js';
import { conSigno } from './saldo-diario.js';
import { esEntrada, type TipoDeMovimiento } from './movimiento-de-lote.js';

/** Lo que se anota sin causa en un día: el mayor entre un porcentaje del lote y un mínimo de cabezas. */
export interface TopeDeMortalidad {
  porcentaje: number;
  cabezas: number;
}

/** Valores iniciales por especie (no son norma): la empresa los cambia con motivo y auditoría. */
export const TOPES_POR_OMISION: Readonly<Partial<Record<Especie, TopeDeMortalidad>>> = {
  ave: { porcentaje: 0.5, cabezas: 3 },
  porcino: { porcentaje: 1, cabezas: 2 },
  ovino: { porcentaje: 0, cabezas: 0 },
  caprino: { porcentaje: 0, cabezas: 0 },
};

export interface MovimientoParaElTope {
  fecha: string;
  tipo: TipoDeMovimiento;
  categoria: string;
  cabezas: number;
}

/** Lo que solo mueve cabezas de sitio: dentro del lote, a otra finca o a otro lote. */
const DE_PASO: ReadonlySet<TipoDeMovimiento> = new Set([
  'paso_entrada',
  'paso_salida',
  'traslado_entrada',
  'traslado_salida',
]);

const sumar = (movimientos: readonly MovimientoParaElTope[]): number =>
  movimientos.reduce((total, m) => total + conSigno(m), 0);

/**
 * El saldo del lote al empezar el día más lo que entró ese día. De los pasos y traslados solo cuenta lo que entró neto
 * (entradas menos salidas, nunca menos de cero): así cambiar de categoría, trasladar de finca o ir y volver no infla el tope.
 */
export function baseDelTope(movimientos: readonly MovimientoParaElTope[], fecha: string): number {
  const antes = sumar(movimientos.filter((m) => m.fecha < fecha));
  const delDia = movimientos.filter((m) => m.fecha === fecha);
  const nuevas = sumar(delDia.filter((m) => esEntrada(m.tipo) && !DE_PASO.has(m.tipo)));
  return antes + nuevas + Math.max(0, sumar(delDia.filter((m) => DE_PASO.has(m.tipo))));
}

export function topeDelDia(base: number, { porcentaje, cabezas }: TopeDeMortalidad): number {
  return Math.max(Math.floor((base * porcentaje) / 100 + 1e-9), cabezas);
}

/** Las muertes y descartes sin causa ya anotados ese día; las bajas con causa no suman. */
export const anotadasSinCausa = (movimientos: readonly MovimientoParaElTope[], fecha: string): number =>
  movimientos
    .filter((m) => m.fecha === fecha && (m.tipo === 'muerte' || m.tipo === 'descarte'))
    .reduce((total, m) => total + m.cabezas, 0);

const porQuePideCausa = (maximo: number, anotadas: number): string =>
  maximo === 0
    ? 'En este lote toda muerte o descarte lleva su causa: diga de qué murieron.'
    : `Sin causa se anotan hasta ${maximo} entre muertes y descartes ese día (ya van ${anotadas}): diga de qué murieron.`;

/**
 * @throws MortalidadPideCausa si lo ya anotado sin causa más lo nuevo pasa el tope del día.
 */
export function exigirDentroDelTope(
  movimientos: readonly MovimientoParaElTope[],
  { fecha, cabezas, tope }: { fecha: string; cabezas: number; tope: TopeDeMortalidad },
): void {
  const maximo = topeDelDia(baseDelTope(movimientos, fecha), tope);
  const anotadas = anotadasSinCausa(movimientos, fecha);
  if (anotadas + cabezas <= maximo) return;
  throw new MortalidadPideCausa(porQuePideCausa(maximo, anotadas), { tope: maximo, anotadas });
}

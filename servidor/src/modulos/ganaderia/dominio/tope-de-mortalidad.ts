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
  parId: string | null;
}

/** El saldo del lote al empezar el día más lo que entró ese día (cambiar de categoría no es entrar). */
export function baseDelTope(movimientos: readonly MovimientoParaElTope[], fecha: string): number {
  const antes = movimientos.filter((m) => m.fecha < fecha).reduce((total, m) => total + conSigno(m), 0);
  const delDia = movimientos.filter((m) => m.fecha === fecha);
  const propios = new Set(delDia.filter((m) => m.tipo === 'paso_salida').map((m) => m.parId));
  const entradas = delDia.filter((m) => esEntrada(m.tipo) && !(m.tipo === 'paso_entrada' && propios.has(m.parId)));
  return entradas.reduce((total, m) => total + m.cabezas, antes);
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

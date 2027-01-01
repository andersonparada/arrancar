import { formatearMes, formatearMonto } from '@/modulos/core/utilidades/formato';
import { aCentavos, deCentavos } from '../presupuestos/montos';
import type { Palabras } from './textos-de-como-va';

export interface MesDeAvance {
  mes: string;
  presupuestado: string;
  real: string;
  pedido?: string;
}

/** Una tarjeta de «cómo va»: cuánto se presupuestó, cuánto va y cuánto queda. */
export interface Avance {
  clave: string;
  nombre: string;
  palabras: Palabras;
  presupuestado: string;
  /** `null` si no se compara. */
  real: string | null;
  /** La frase grande: «Le quedan Q5,000.00», «Se pasó por…». */
  frase: string;
  tono: 'bien' | 'mal' | 'neutro';
  /** De 0 a 100, para la barra. */
  porcentaje: number | null;
  notas: string[];
  meses: MesDeAvance[];
  detalle: { nombre: string; monto: string }[];
}

export type DatosDeAvance = Pick<Avance, 'clave' | 'nombre' | 'palabras' | 'presupuestado' | 'real'> &
  Partial<Pick<Avance, 'notas' | 'meses' | 'detalle'>> & { queda: string | null };

function fraseDe({ queda, pasarseEsBueno, pasado }: Palabras, resto: number): string {
  if (resto >= 0) return `${queda} ${formatearMonto(deCentavos(resto))}`;
  return `${pasado} ${formatearMonto(deCentavos(-resto))}${pasarseEsBueno ? ' (bien)' : ''}`;
}

function tonoDe({ pasarseEsBueno }: Palabras, resto: number): Avance['tono'] {
  if (pasarseEsBueno) return resto <= 0 ? 'bien' : 'neutro';
  return resto < 0 ? 'mal' : 'bien';
}

function porcentajeDe(presupuestado: string, real: string): number {
  const base = aCentavos(presupuestado);
  const hecho = aCentavos(real);
  if (base <= 0) return hecho > 0 ? 100 : 0;
  return Math.min(100, Math.max(0, Math.round((hecho / base) * 100)));
}

export function avance(datos: DatosDeAvance): Avance {
  const { queda, notas = [], meses = [], detalle = [], ...resto } = datos;
  const comun = { ...resto, notas, meses, detalle };
  if (resto.real === null || queda === null)
    return { ...comun, frase: 'No se compara', tono: 'neutro', porcentaje: null };
  const saldo = aCentavos(queda);
  return {
    ...comun,
    frase: fraseDe(resto.palabras, saldo),
    tono: tonoDe(resto.palabras, saldo),
    porcentaje: porcentajeDe(resto.presupuestado, resto.real),
  };
}

/** «enero 2027: presupuestado Q1, gastado Q2», solo los meses con algo. */
export const conMovimiento = (meses: readonly MesDeAvance[]): MesDeAvance[] =>
  meses.filter((m) => aCentavos(m.presupuestado) !== 0 || aCentavos(m.real) !== 0 || aCentavos(m.pedido ?? '0') !== 0);

export const nombreDeMes = (mes: string): string => formatearMes(mes);

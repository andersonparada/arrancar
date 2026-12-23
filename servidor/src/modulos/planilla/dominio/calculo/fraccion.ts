import { dividirRedondeando } from '../formula/escala.js';

/**
 * Un número racional exacto. Los días del jornalero y los cocientes de la planilla (un séptimo entre 6, la bonificación
 * entre 30) no caben en centésimas sin perder un centavo: se operan como fracciones y se redondean una sola vez, al final
 * (`docs/modulos/diseno-planilla.md` §3.9: «cada línea a centavos, round half up»).
 */
export interface Fraccion {
  readonly num: bigint;
  readonly den: bigint;
}

const mcd = (a: bigint, b: bigint): bigint => (b === 0n ? a : mcd(b, a % b));

/** La fracción reducida; el denominador siempre es positivo. @throws Error si el denominador es cero. */
export function fraccion(num: number | bigint, den: number | bigint = 1n): Fraccion {
  const n = BigInt(num);
  const d = BigInt(den);
  if (d === 0n) throw new Error('Una fracción no puede tener denominador cero.');
  const divisor = mcd(n < 0n ? -n : n, d < 0n ? -d : d) || 1n;
  const signo = d < 0n ? -1n : 1n;
  return { num: (signo * n) / divisor, den: (signo * d) / divisor };
}

export const CERO: Fraccion = fraccion(0);

export const sumar = (a: Fraccion, b: Fraccion): Fraccion => fraccion(a.num * b.den + b.num * a.den, a.den * b.den);

export const restar = (a: Fraccion, b: Fraccion): Fraccion => fraccion(a.num * b.den - b.num * a.den, a.den * b.den);

export const por = (a: Fraccion, b: Fraccion): Fraccion => fraccion(a.num * b.num, a.den * b.den);

/** @throws Error si `b` es cero. */
export const entre = (a: Fraccion, b: Fraccion): Fraccion => fraccion(a.num * b.den, a.den * b.num);

export const esMenor = (a: Fraccion, b: Fraccion): boolean => a.num * b.den < b.num * a.den;

export const menor = (a: Fraccion, b: Fraccion): Fraccion => (esMenor(b, a) ? b : a);

export const mayor = (a: Fraccion, b: Fraccion): Fraccion => (esMenor(a, b) ? b : a);

export const esCero = (a: Fraccion): boolean => a.num === 0n;

export const sumaDe = (valores: readonly Fraccion[]): Fraccion => valores.reduce(sumar, CERO);

/** Entero más cercano (la mitad se aleja del cero). */
export const aEntero = (a: Fraccion): number => Number(dividirRedondeando(a.num, a.den));

/** El entero sin pasarse (para fracciones no negativas): lo contado nunca pasa de lo pagado. */
export const aEnteroHaciaAbajo = (a: Fraccion): number => Number(a.num / a.den);

/** Centésimas (dos decimales), para guardar días en `numeric(5,2)`. */
export const aCentesimas = (a: Fraccion): number => Number(dividirRedondeando(a.num * 100n, a.den));

/** El número con dos decimales como texto (`"4.67"`). */
export function aTexto(a: Fraccion): string {
  const centesimas = aCentesimas(a);
  const absoluto = Math.abs(centesimas);
  const signo = centesimas < 0 ? '-' : '';
  return `${signo}${Math.trunc(absoluto / 100)}.${String(absoluto % 100).padStart(2, '0')}`;
}

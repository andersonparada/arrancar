import { FormulaDivisionPorCero, FormulaResultadoInvalido } from '../errores-de-concepto.js';

/** Cuatro decimales: todo el cálculo de las fórmulas es de enteros escalados, nunca `float` (S8). */
export const ESCALA = 10_000n;
const MAXIMO_INTERMEDIO = 10n ** 24n;
/** `numeric(14,2)` en centavos. */
const MAXIMO_EN_CENTAVOS = 99_999_999_999_999n;

/** Cociente redondeado al entero más cercano (la mitad se aleja del cero). */
export function dividirRedondeando(numerador: bigint, divisor: bigint): bigint {
  const signo = numerador < 0n !== divisor < 0n ? -1n : 1n;
  const n = numerador < 0n ? -numerador : numerador;
  const d = divisor < 0n ? -divisor : divisor;
  return signo * ((2n * n + d) / (2n * d));
}

/** Un valor intermedio fuera de todo rango razonable no se sigue operando. */
export function acotar(valor: bigint): bigint {
  if (valor > MAXIMO_INTERMEDIO || valor < -MAXIMO_INTERMEDIO) throw new FormulaResultadoInvalido();
  return valor;
}

export function multiplicar(a: bigint, b: bigint): bigint {
  return acotar(dividirRedondeando(a * b, ESCALA));
}

/** @throws FormulaDivisionPorCero si `b` es cero. */
export function dividir(a: bigint, b: bigint): bigint {
  if (b === 0n) throw new FormulaDivisionPorCero();
  return acotar(dividirRedondeando(a * ESCALA, b));
}

/** Redondea a `decimales` (0 a 4) decimales. */
export function redondearA(valor: bigint, decimales: number): bigint {
  const paso = 10n ** BigInt(4 - decimales);
  return dividirRedondeando(valor, paso) * paso;
}

/** Un número escrito (`12.5`) como entero escalado, o `null` si lleva más de cuatro decimales o no es un número. */
export function aEscalado(texto: string): bigint | null {
  const partes = /^(\d{1,12})(?:\.(\d{1,4}))?$/.exec(texto.trim());
  if (!partes) return null;
  return BigInt(`${partes[1]}${(partes[2] ?? '').padEnd(4, '0')}`);
}

/**
 * El resultado de una fórmula en centavos.
 * @throws FormulaResultadoInvalido si es negativo o no cabe en `numeric(14,2)`: no se recorta en silencio.
 */
export function aCentavosDelResultado(valor: bigint): bigint {
  const centavos = dividirRedondeando(valor, 100n);
  if (centavos < 0n || centavos > MAXIMO_EN_CENTAVOS) throw new FormulaResultadoInvalido();
  return centavos;
}

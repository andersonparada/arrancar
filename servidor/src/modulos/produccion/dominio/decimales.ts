import { DatoInvalido } from '../../core/compartido/dominio/errores.js';

/** Un número escrito como texto no es un decimal válido o trae más decimales de los que se guardan. */
export class NumeroInvalido extends DatoInvalido {
  readonly codigo = 'numero_invalido';
}

/** Pasa un decimal escrito como texto a un entero con `decimales` cifras, sin coma flotante. */
export function aEntero(texto: string, decimales: number): bigint {
  const partes = /^(\d+)(?:\.(\d*))?$/.exec(texto.trim());
  const fraccion = partes?.[2] ?? '';
  if (!partes || /[^0]/.test(fraccion.slice(decimales))) {
    throw new NumeroInvalido(`"${texto}" no es un número con ${decimales} decimales como máximo.`);
  }
  return BigInt(partes[1]! + fraccion.slice(0, decimales).padEnd(decimales, '0'));
}

/** Lo contrario de `aEntero`: `125000n` con 4 decimales es `"12.5000"`. */
export function aTexto(valor: bigint, decimales: number): string {
  const digitos = valor.toString().padStart(decimales + 1, '0');
  return `${digitos.slice(0, digitos.length - decimales)}.${digitos.slice(digitos.length - decimales)}`;
}

/** División entera al más cercano (la mitad sube). Solo para números no negativos. */
export const dividir = (dividendo: bigint, divisor: bigint): bigint => (dividendo * 2n + divisor) / (divisor * 2n);

/** Cantidades: diezmilésimas. */
export const aCantidad = (texto: string): bigint => aEntero(texto, 4);
export const deCantidad = (valor: bigint): string => aTexto(valor, 4);
/** Costos unitarios: millonésimas. */
export const aCostoUnitario = (texto: string): bigint => aEntero(texto, 6);
/** Dinero: centavos. */
export const aCentavos = (texto: string): bigint => aEntero(texto, 2);
export const deCentavos = (valor: bigint): string => aTexto(valor, 2);

import { errorDeCifra } from '@/modulos/core/utilidades/cifra-escrita';
import { sinMiles } from '@/modulos/core/utilidades/numero-escrito';

/** Cantidades y horas como las acepta el servidor: hasta dos decimales, con punto (la coma solo separa miles). */
const NUMERO = /^\d{1,8}(\.\d{1,2})?$/;

export const comoNumero = (texto: string): number | null => {
  const limpio = sinMiles(texto.trim());
  return NUMERO.test(limpio) && Number(limpio) > 0 ? Number(limpio) : null;
};

/** El texto que se manda: nulo si está vacío o no es un número mayor que cero. */
export const numeroAEnviar = (texto: string): string | null =>
  comoNumero(texto) === null ? null : sinMiles(texto.trim());

/** El tope de horas de un día que acepta el servidor. */
export const MAXIMO_DE_HORAS = 24;

export const pasaDeUnDia = (texto: string): boolean => (comoNumero(texto) ?? 0) > MAXIMO_DE_HORAS;

/** Las horas que se mandan: unas que no caben en un día no viajan, para que no se rechace todo el borrador. */
export const horasAEnviar = (texto: string): string | null => (pasaDeUnDia(texto) ? null : numeroAEnviar(texto));

/** Algo escrito que no sirve: vacío sí se puede guardar (queda pendiente). */
export const malEscrito = (texto: string): boolean => texto.trim() !== '' && comoNumero(texto) === null;

/** Lo que se explica bajo la casilla que `malEscrito` pinta de rojo. */
export const errorDeLaCasilla = (texto: string): string | null => {
  if (!malEscrito(texto)) return null;
  return errorDeCifra(texto, 2) ?? 'Escriba un número mayor que cero, o deje la casilla vacía.';
};

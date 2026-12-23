/** Cantidades y horas como las acepta el servidor: hasta dos decimales, con punto o coma. */
const NUMERO = /^\d{1,8}([.,]\d{1,2})?$/;

export const comoNumero = (texto: string): number | null => {
  const limpio = texto.trim();
  return NUMERO.test(limpio) && Number(limpio.replace(',', '.')) > 0 ? Number(limpio.replace(',', '.')) : null;
};

/** El texto que se manda: nulo si está vacío o no es un número mayor que cero. */
export const numeroAEnviar = (texto: string): string | null =>
  comoNumero(texto) === null ? null : texto.trim().replace(',', '.');

/** El tope de horas de un día que acepta el servidor. */
export const MAXIMO_DE_HORAS = 24;

export const pasaDeUnDia = (texto: string): boolean => (comoNumero(texto) ?? 0) > MAXIMO_DE_HORAS;

/** Las horas que se mandan: unas que no caben en un día no viajan, para que no se rechace todo el borrador. */
export const horasAEnviar = (texto: string): string | null => (pasaDeUnDia(texto) ? null : numeroAEnviar(texto));

/** Algo escrito que no sirve: vacío sí se puede guardar (queda pendiente). */
export const malEscrito = (texto: string): boolean => texto.trim() !== '' && comoNumero(texto) === null;

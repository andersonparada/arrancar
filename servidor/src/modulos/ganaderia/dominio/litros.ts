import { LecheInvalida } from './errores-de-leche.js';

/** Hasta ocho enteros y dos decimales: cabe en `numeric(10,2)`. */
const DOS_DECIMALES = /^\d{1,8}(\.\d{1,2})?$/;

/**
 * Los litros de la leche se comparan en centilitros enteros para que las sumas cuadren sin errores de decimales.
 * @throws LecheInvalida si el texto no es un número positivo o cero con hasta dos decimales.
 */
export function aCentilitros(litros: string, campo = 'Litros'): number {
  if (!DOS_DECIMALES.test(litros)) throw new LecheInvalida(`"${campo}" debe ser un número con hasta dos decimales.`);
  const [enteros = '0', decimales = ''] = litros.split('.');
  return Number(enteros) * 100 + Number(decimales.padEnd(2, '0'));
}

/** El texto de litros con sus dos decimales (`12.5` pasa a `12.50`). */
export function deCentilitros(centilitros: number): string {
  return (centilitros / 100).toFixed(2);
}

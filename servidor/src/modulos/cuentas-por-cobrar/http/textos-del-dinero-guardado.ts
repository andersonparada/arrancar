import { z } from 'zod';

/**
 * PostgreSQL no guarda el carácter nulo ni medio carácter suelto: se rechazan aquí, porque fallar al insertar, después
 * de comparar con el saldo, delataría si el monto cabía.
 */
export const textoQueLaBaseGuarda = (maximo: number) =>
  z
    .string()
    .trim()
    .max(maximo)
    .refine((valor) => !valor.includes('\u0000') && !/\p{Surrogate}/u.test(valor), 'Quite los caracteres no válidos.');

export const montoEscrito = () =>
  z.string().regex(/^\d{1,12}(\.\d{1,2})?$/, 'Escriba el monto con hasta dos decimales.');

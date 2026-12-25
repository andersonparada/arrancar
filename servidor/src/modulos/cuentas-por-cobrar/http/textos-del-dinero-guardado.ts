import { z } from 'zod';
import { laBaseLoGuarda } from '../dominio/texto-que-la-base-guarda.js';

/**
 * Lo que la base no guarda se rechaza aquí: fallar al insertar, después de comparar con el saldo, delataría si el monto
 * cabía.
 */
export const textoQueLaBaseGuarda = (maximo: number) =>
  z.string().trim().max(maximo).refine(laBaseLoGuarda, 'Quite los caracteres no válidos.');

export const montoEscrito = (enteros = 12) =>
  z.string().regex(new RegExp(`^\\d{1,${enteros}}(\\.\\d{1,2})?$`), 'Escriba el monto con hasta dos decimales.');

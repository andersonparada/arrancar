import { PesajeDeLoteInvalido, PesajeInvalido } from './errores-de-pesajes.js';

/** El peso de un animal cabe en numeric(7,2) y el total de un lote en numeric(10,2). */
const TOPE_DEL_PESO_DE_UN_ANIMAL_KG = 100000;
const TOPE_DEL_PESO_TOTAL_KG = 100000000;
const TOPE_DE_CABEZAS = 1000000;

const DOS_DECIMALES = /^\d+(\.\d{1,2})?$/;
const UN_DECIMAL = /^\d(\.\d)?$/;

/** Mayor que cero y menor que el tope, con a lo sumo dos decimales. */
function pesoValido(valor: string, tope: number): boolean {
  return DOS_DECIMALES.test(valor) && Number(valor) > 0 && Number(valor) < tope;
}

/** Lo que revisa el dominio de un pesaje individual. */
export interface DatosParaRevisarDelPesaje {
  pesoKg: string;
  condicionCorporal: string | null;
}

/**
 * El peso es mayor que cero y cabe en la columna; la condición corporal, si se anota, va de 1 a 5 con un decimal.
 * @throws PesajeInvalido si no cumple.
 */
export function exigirDatosDelPesaje({ pesoKg, condicionCorporal }: DatosParaRevisarDelPesaje): void {
  if (!pesoValido(pesoKg, TOPE_DEL_PESO_DE_UN_ANIMAL_KG))
    throw new PesajeInvalido('El peso debe ser mayor que cero, con hasta dos decimales.');
  if (condicionCorporal === null) return;
  const condicion = Number(condicionCorporal);
  if (!UN_DECIMAL.test(condicionCorporal) || condicion < 1 || condicion > 5)
    throw new PesajeInvalido('La condición corporal va de 1 a 5, con un decimal.');
}

/** Lo que revisa el dominio de un pesaje de lote. */
export interface DatosParaRevisarDelPesajeDeLote {
  cabezasPesadas: number;
  pesoTotalKg: string;
}

/**
 * Las cabezas pesadas son un entero mayor que cero (todas las del lote o una muestra) y el peso total, mayor que cero.
 * @throws PesajeDeLoteInvalido si no cumple.
 */
export function exigirDatosDelPesajeDeLote({ cabezasPesadas, pesoTotalKg }: DatosParaRevisarDelPesajeDeLote): void {
  if (!Number.isInteger(cabezasPesadas) || cabezasPesadas <= 0 || cabezasPesadas >= TOPE_DE_CABEZAS)
    throw new PesajeDeLoteInvalido('Las cabezas pesadas son un número entero mayor que cero.');
  if (!pesoValido(pesoTotalKg, TOPE_DEL_PESO_TOTAL_KG))
    throw new PesajeDeLoteInvalido('El peso total debe ser mayor que cero, con hasta dos decimales.');
}

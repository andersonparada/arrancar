import { SuministroInvalido } from './errores-de-suministros.js';

/** La cantidad cabe en numeric(14,3) y los kilos en numeric(12,2). */
const TOPE_DE_LA_CANTIDAD = 100000000000;
const TOPE_DE_LOS_KILOS = 10000000000;
const LARGO_MAXIMO_DE_OBSERVACIONES = 300;

const TRES_DECIMALES = /^\d+(\.\d{1,3})?$/;
const DOS_DECIMALES = /^\d+(\.\d{1,2})?$/;

/** Lo que revisa el dominio de un suministro. */
export interface DatosParaRevisarDelSuministro {
  cantidad: string;
  kilos: string | null;
  observaciones: string | null;
}

/** Mayor que cero y menor que el tope, con a lo sumo los decimales de `forma`. */
const numeroValido = (valor: string, forma: RegExp, tope: number) =>
  forma.test(valor) && Number(valor) > 0 && Number(valor) < tope;

/**
 * La cantidad es mayor que cero (hasta tres decimales, en la unidad base del artículo); los kilos, si se anotan, también
 * (hasta dos decimales); las observaciones llevan hasta 300 caracteres.
 * @throws SuministroInvalido si no cumple.
 */
export function exigirDatosDelSuministro({ cantidad, kilos, observaciones }: DatosParaRevisarDelSuministro): void {
  if (!numeroValido(cantidad, TRES_DECIMALES, TOPE_DE_LA_CANTIDAD))
    throw new SuministroInvalido('La cantidad debe ser mayor que cero, con hasta tres decimales.');
  if (kilos !== null && !numeroValido(kilos, DOS_DECIMALES, TOPE_DE_LOS_KILOS))
    throw new SuministroInvalido('Los kilos deben ser mayores que cero, con hasta dos decimales.');
  if (observaciones !== null && observaciones.length > LARGO_MAXIMO_DE_OBSERVACIONES)
    throw new SuministroInvalido('Las observaciones llevan hasta 300 caracteres.');
}

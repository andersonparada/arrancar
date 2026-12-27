import type { Especie } from '../especies';
import { soloBovinos } from '../textos-por-especie';

/** Las especies que se ordeñan: también hay que escribir sus días de retiro de leche. */
const CON_LECHE: readonly Especie[] = ['ovino', 'caprino'];

type DiasEscritos = { diasDeRetiroDeLeche: string; diasDeRetiroDeCarne: string };

/**
 * Fuera de bovinos y búfalos los productos no traen el retiro de la especie: hay que escribir el de la etiqueta.
 * Devuelve los errores por campo de lo que falte.
 */
export function erroresDeRetiroDeEtiqueta(edicion: DiasEscritos, especie: Especie): Record<string, string> {
  if (soloBovinos([especie])) return {};
  const errores: Record<string, string> = {};
  if (!edicion.diasDeRetiroDeCarne.trim())
    errores.diasDeRetiroDeCarne = 'Escriba los días de retiro de carne de la etiqueta (0 si no tiene).';
  if (CON_LECHE.includes(especie) && !edicion.diasDeRetiroDeLeche.trim())
    errores.diasDeRetiroDeLeche = 'Escriba los días de retiro de leche de la etiqueta (0 si no tiene).';
  return errores;
}

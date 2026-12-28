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

/** De las aves, las que nunca ponen: si el lote solo ha tenido estas, no se pregunta por sus huevos. */
const AVES_QUE_NO_PONEN: readonly string[] = ['pollo_de_engorde', 'gallo'];

/**
 * Si se pregunta el retiro de huevos: en aves que ponen o van a poner. Sin categorías a la mano también se pregunta,
 * porque el servidor lo exige.
 */
export const pideRetiroDeHuevos = (especie: Especie, categoriasTenidas: readonly string[]): boolean =>
  especie === 'ave' &&
  (!categoriasTenidas.length || categoriasTenidas.some((categoria) => !AVES_QUE_NO_PONEN.includes(categoria)));

export const errorDeRetiroDeHuevos = (dias: string): Record<string, string> =>
  dias.trim() ? {} : { diasDeRetiroDeHuevos: 'Escriba los días de retiro de huevos de la etiqueta (0 si no pide).' };

/** «La etiqueta no pide retiro»: escribe 0 en todas las casillas que se ven. */
export const sinRetiroEnLaEtiqueta = <T extends DiasEscritos & { diasDeRetiroDeHuevos: string }>(
  edicion: T,
  sinLeche: boolean,
): T => ({
  ...edicion,
  diasDeRetiroDeCarne: '0',
  diasDeRetiroDeHuevos: '0',
  ...(sinLeche ? {} : { diasDeRetiroDeLeche: '0' }),
});

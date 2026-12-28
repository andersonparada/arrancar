import { RetiroSinConfirmar } from './errores-de-sanidad.js';
import type { Especie } from './especies.js';

/** De las aves, las que nunca ponen: si el lote solo ha tenido estas, no se pregunta por sus huevos. */
const AVES_QUE_NO_PONEN: ReadonlySet<string> = new Set(['pollo_de_engorde', 'gallo']);

/** Si el lote ha tenido aves que ponen o van a poner (las pollitas también: el retiro puede alcanzar la postura). */
export const exigeRetiroDeHuevos = (especie: Especie, categoriasTenidas: readonly string[]): boolean =>
  especie === 'ave' && categoriasTenidas.some((categoria) => !AVES_QUE_NO_PONEN.has(categoria));

/**
 * @throws RetiroSinConfirmar si el lote tiene o tuvo aves que ponen y no se dijeron los días de la etiqueta.
 */
export function exigirRetiroDeHuevos(
  { especie, categorias }: { especie: Especie; categorias: readonly string[] },
  dias: number | null,
): void {
  if (dias !== null || !exigeRetiroDeHuevos(especie, categorias)) return;
  throw new RetiroSinConfirmar(
    'Escriba los días de retiro de huevos que dice la etiqueta del producto (0 si la etiqueta no pide retiro).',
  );
}

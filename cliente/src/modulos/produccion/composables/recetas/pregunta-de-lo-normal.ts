import { cuantos, enFrase, unidadEnPlural, unidadEnSingular } from '@/modulos/core/utilidades/unidades';
import type { EdicionDeReceta } from './edicion-de-receta';
import type { CatalogosDeReceta } from './usar-catalogos-de-receta';

type Catalogos = Pick<CatalogosDeReceta, 'nombreDe' | 'nombreDeUnidad' | 'unidadBaseDe'>;

const AYUDA = 'Si no sabe, déjelo vacío: así no se pregunta nada al anotar el lote.';

/** «libra de queso»: en qué se anota el primer principal y cómo se llama. */
function cadaCuanto({ productos }: EdicionDeReceta, catalogos: Catalogos): string {
  const primero = productos.find((p) => p.clase === 'principal');
  const unidad = catalogos.nombreDeUnidad(primero?.unidadId ?? null) || 'unidad';
  return `${unidadEnSingular(unidad)} de ${enFrase(catalogos.nombreDe(primero?.articuloId ?? '') || 'producto')}`;
}

/** Si la materia prima y todos los productos se pesan: entonces es un despiece y lo normal es un porcentaje. */
export function sePesaTodo(edicion: EdicionDeReceta, unidadBaseDe: Catalogos['unidadBaseDe']): boolean {
  const materia = edicion.materia.articulos[0]!.articuloId;
  const ids = [materia, ...edicion.productos.map((p) => p.articuloId)];
  return ids.every((id) => !id || unidadBaseDe(id)?.magnitud === 'masa');
}

/**
 * En peso se pregunta el porcentaje aprovechado; si no, cuánta materia prima lleva una unidad del primer producto, en
 * las mismas unidades en que se compara al anotar el lote: la de la tanda y en la que se anota el producto.
 */
export function preguntaDeLoNormal(edicion: EdicionDeReceta, catalogos: Catalogos) {
  if (sePesaTodo(edicion, catalogos.unidadBaseDe)) {
    return { etiqueta: '¿Cuánto aprovecha normalmente? (%)', ayuda: AYUDA };
  }
  const unidad = catalogos.nombreDeUnidad(edicion.unidadId) || 'unidad';
  const materia = catalogos.nombreDe(edicion.materia.articulos[0]!.articuloId ?? '') || 'materia prima';
  const usa = `${unidadEnPlural(unidad)} de ${enFrase(materia)} usa`;
  return { etiqueta: `¿${cuantos(unidad)} ${usa} por cada ${cadaCuanto(edicion, catalogos)}?`, ayuda: AYUDA };
}

/**
 * Cambiar la unidad o el artículo cambia lo que se pregunta: el número anterior ya significaría otra cosa, así que se
 * vacía y se avisa. El porcentaje no depende de unidades.
 */
export function conLoNormalVigente(antes: EdicionDeReceta, ahora: EdicionDeReceta, catalogos: Catalogos) {
  const escrito = ahora.rendimientoNormal;
  if (ahora.rinde !== 'varios' || !escrito || antes.rendimientoNormal !== escrito) return ahora;
  const cambio = preguntaDeLoNormal(antes, catalogos).etiqueta !== preguntaDeLoNormal(ahora, catalogos).etiqueta;
  return cambio ? { ...ahora, rendimientoNormal: '', seBorroLoNormal: true } : ahora;
}

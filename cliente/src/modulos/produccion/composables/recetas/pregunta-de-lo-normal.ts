import type { EdicionDeReceta } from './edicion-de-receta';
import type { CatalogosDeReceta } from './usar-catalogos-de-receta';

type Catalogos = Pick<CatalogosDeReceta, 'nombreDe' | 'nombreDeUnidad' | 'unidadBaseDe'>;

const AYUDA = 'Si no sabe, déjelo vacío: así no se pregunta nada al anotar el lote.';

/** «Botella de Queso»: en qué se anota el primer principal y cómo se llama. */
function cadaCuanto({ productos }: EdicionDeReceta, catalogos: Catalogos): string {
  const primero = productos.find((p) => p.clase === 'principal');
  const unidad = catalogos.nombreDeUnidad(primero?.unidadId ?? null) || 'unidad';
  return `${unidad} de ${catalogos.nombreDe(primero?.articuloId ?? '') || 'producto'}`;
}

/**
 * En peso se pregunta el porcentaje aprovechado; si no, cuánta materia prima lleva una unidad del primer producto, en
 * las mismas unidades en que se compara al anotar el lote: la de la tanda y en la que se anota el producto.
 */
export function preguntaDeLoNormal(edicion: EdicionDeReceta, catalogos: Catalogos) {
  const materia = edicion.materia.articulos[0]!.articuloId;
  const ids = [materia, ...edicion.productos.map((p) => p.articuloId)];
  const todoPesa = ids.every((id) => !id || catalogos.unidadBaseDe(id)?.magnitud === 'masa');
  if (todoPesa) return { etiqueta: '¿Cuánto aprovecha normalmente? (%)', ayuda: AYUDA };
  const unidad = catalogos.nombreDeUnidad(edicion.unidadId);
  const cada = cadaCuanto(edicion, catalogos);
  return { etiqueta: `¿Cuánta materia prima usa por cada ${cada}? (${unidad})`, ayuda: AYUDA };
}

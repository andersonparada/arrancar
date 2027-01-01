import type { EdicionDeReceta } from './edicion-de-receta';
import type { CatalogosDeReceta } from './usar-catalogos-de-receta';

type Catalogos = Pick<CatalogosDeReceta, 'nombreDe' | 'unidadBaseDe'>;

const AYUDA = 'Si no sabe, déjelo vacío: así no se pregunta nada al anotar el lote.';

/** «Libra de Queso»: en qué se cuenta el primer principal y cómo se llama. */
function cadaCuanto({ productos }: EdicionDeReceta, catalogos: Catalogos): string {
  const primero = productos.find((p) => p.clase === 'principal')?.articuloId ?? null;
  const unidad = catalogos.unidadBaseDe(primero)?.nombre ?? 'unidad';
  return `${unidad} de ${catalogos.nombreDe(primero ?? '') || 'producto'}`;
}

/** En peso se pregunta el porcentaje aprovechado; si no, cuánta materia prima lleva una unidad del primer producto. */
export function preguntaDeLoNormal(edicion: EdicionDeReceta, catalogos: Catalogos) {
  const materia = edicion.materia.articulos[0]!.articuloId;
  const ids = [materia, ...edicion.productos.map((p) => p.articuloId)];
  const todoPesa = ids.every((id) => !id || catalogos.unidadBaseDe(id)?.magnitud === 'masa');
  if (todoPesa) return { etiqueta: '¿Cuánto aprovecha normalmente? (%)', ayuda: AYUDA };
  const unidad = catalogos.unidadBaseDe(materia)?.nombre ?? '';
  const cada = cadaCuanto(edicion, catalogos);
  return { etiqueta: `¿Cuánta materia prima usa por cada ${cada}? (${unidad})`, ayuda: AYUDA };
}

import { extrasDe, marcasDe } from './detalles-de-receta';
import type { EdicionDeReceta, RenglonEditado } from './edicion-de-receta';
import type { CatalogosDeReceta } from './usar-catalogos-de-receta';

type Nombres = Pick<CatalogosDeReceta, 'nombreDe' | 'unidadesDe'>;

const unidadDe = (catalogos: Nombres, articuloId: string | null, unidadId: string | null): string =>
  catalogos.unidadesDe(articuloId).find((u) => u.valor === unidadId)?.texto ?? '';

const lineaDe = (renglon: RenglonEditado, catalogos: Nombres): string =>
  renglon.articulos
    .map(
      (a) =>
        `${a.cantidad} ${unidadDe(catalogos, a.articuloId, a.unidadId)} de ${catalogos.nombreDe(a.articuloId!)}` +
        (Number(a.pierdeDeDiez || 0) ? ` (de cada 10 se pierden ${a.pierdeDeDiez})` : ''),
    )
    .join(' o ') +
  (renglon.veces > 1 ? ` (${renglon.veces} veces)` : '') +
  marcasDe(renglon.seEligeAlVender, renglon.sePuedeQuitar);

/** Lo que se va a guardar, en frases, para revisarlo antes. */
export function resumenDeEdicion(edicion: EdicionDeReceta, catalogos: Nombres) {
  return {
    titulo: edicion.nombre.trim() || catalogos.nombreDe(edicion.articuloId ?? ''),
    alcanza: `${edicion.rendimiento} ${unidadDe(catalogos, edicion.articuloId, edicion.unidadId)}`,
    ingredientes: edicion.renglones.map((renglon) => lineaDe(renglon, catalogos)),
    extras: extrasDe(edicion),
  };
}

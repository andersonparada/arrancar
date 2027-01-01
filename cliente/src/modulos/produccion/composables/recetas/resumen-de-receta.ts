import { formatearMonto } from '@/modulos/core/utilidades/formato';
import { extrasDe, marcasDe } from './detalles-de-receta';
import type { EdicionDeReceta, ProductoDeRecetaEditado, RenglonEditado } from './edicion-de-receta';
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

const lineaDeProducto = (p: ProductoDeRecetaEditado, catalogos: Nombres): string => {
  const precio = p.precio ? ` · a ${formatearMonto(p.precio)}` : '';
  const poco = p.clase === 'subproducto' ? ' (de poco valor)' : '';
  return `${catalogos.nombreDe(p.articuloId ?? '')} en ${unidadDe(catalogos, p.articuloId, p.unidadId)}${poco}${precio}`;
};

function resumenDeVarios(edicion: EdicionDeReceta, catalogos: Nombres) {
  const materia = edicion.materia.articulos.map((a) => catalogos.nombreDe(a.articuloId ?? '')).join(' o ');
  const unidad = unidadDe(catalogos, edicion.materia.articulos[0]!.articuloId, edicion.unidadId);
  return {
    titulo: edicion.nombre.trim() || `Despiece de ${materia}`,
    alcanza: `${edicion.rendimiento} ${unidad} de ${materia}`,
    productos: edicion.productos.map((p) => lineaDeProducto(p, catalogos)),
    ingredientes: edicion.renglones.map((renglon) => lineaDe(renglon, catalogos)),
    extras: extrasDe({ ...edicion, diasDeVida: '' }),
  };
}

/** Lo que se va a guardar, en frases, para revisarlo antes. */
export function resumenDeEdicion(edicion: EdicionDeReceta, catalogos: Nombres) {
  if (edicion.rinde === 'varios') return resumenDeVarios(edicion, catalogos);
  return {
    titulo: edicion.nombre.trim() || catalogos.nombreDe(edicion.articuloId ?? ''),
    alcanza: `${edicion.rendimiento} ${unidadDe(catalogos, edicion.articuloId, edicion.unidadId)}`,
    productos: [] as string[],
    ingredientes: edicion.renglones.map((renglon) => lineaDe(renglon, catalogos)),
    extras: extrasDe(edicion),
  };
}

import type { DatosDeReceta, ProductoDeReceta, Renglon, SeHace } from '../../servicios/recetas.api';
import type { EdicionDeReceta, ProductoDeRecetaEditado, RenglonEditado } from './edicion-de-receta';
import { mermaDesdeDiez } from './merma';
import { nombrePorOmision } from './nombre-de-receta';
import type { CatalogosDeReceta } from './usar-catalogos-de-receta';

function renglonDe(renglon: RenglonEditado, seHace: SeHace, nombreDe: (id: string) => string): Renglon {
  const alVender = seHace === 'al_vender';
  return {
    nombre: renglon.nombre.trim() || nombreDe(renglon.articulos[0]!.articuloId!),
    veces: renglon.veces,
    seEligeAlVender: alVender && renglon.seEligeAlVender,
    sePuedeQuitar: alVender && renglon.sePuedeQuitar,
    articulos: renglon.articulos.map((a, posicion) => ({
      ...{ articuloId: a.articuloId!, cantidad: a.cantidad, unidadId: a.unidadId!, principal: posicion === 0 },
      mermaPorcentaje: mermaDesdeDiez(a.pierdeDeDiez),
    })),
  };
}

/** La materia prima es la tanda misma: con su cantidad y unidad, y sin merma. */
function renglonDeMateria(edicion: EdicionDeReceta, nombreDe: (id: string) => string): Renglon {
  const { materia, rendimiento, unidadId } = edicion;
  return {
    nombre: materia.nombre.trim() || nombreDe(materia.articulos[0]!.articuloId!),
    ...{ veces: 1, seEligeAlVender: false, sePuedeQuitar: false, esBase: true },
    articulos: materia.articulos.map((a, posicion) => ({
      ...{ articuloId: a.articuloId!, cantidad: rendimiento, unidadId: unidadId!, principal: posicion === 0 },
      mermaPorcentaje: '0',
    })),
  };
}

const productoDe = (p: ProductoDeRecetaEditado): ProductoDeReceta => ({
  ...{ articuloId: p.articuloId!, unidadId: p.unidadId!, clase: p.clase },
  precioDeReferencia: p.precio || null,
  ...{ sinIva: p.sinIva, usarSiemprePrecio: p.usarSiemprePrecio },
  diasDeVida: p.diasDeVida ? Number(p.diasDeVida) : null,
});

type UnidadBaseDe = CatalogosDeReceta['unidadBaseDe'];

function datosDeVarios(
  edicion: EdicionDeReceta,
  nombreDe: (id: string) => string,
  unidadBaseDe?: UnidadBaseDe,
): DatosDeReceta {
  const comunes = comunesDe(edicion);
  const renglones = edicion.renglones.map((renglon) => renglonDe(renglon, 'por_lote', nombreDe));
  return {
    ...{ articuloId: null, rinde: 'varios', seHace: 'por_lote' },
    nombre: edicion.nombre.trim() || nombrePorOmision(edicion, { nombreDe, ...(unidadBaseDe && { unidadBaseDe }) }),
    version: {
      ...comunes,
      diasDeVida: null,
      rendimientoNormal: edicion.rendimientoNormal || null,
      renglones: [renglonDeMateria(edicion, nombreDe), ...renglones],
      productos: edicion.productos.map(productoDe),
    },
  };
}

/** Lo que llevan las versiones de una y de varias cosas. */
const comunesDe = (edicion: EdicionDeReceta) => ({
  rendimiento: edicion.rendimiento,
  unidadId: edicion.unidadId!,
  manoDeObra: edicion.manoDeObra || '0',
  gastosIndirectos: edicion.gastosIndirectos || '0',
  preparacion: edicion.preparacion.trim() || null,
});

/** Lo que se manda al servidor; solo se llama cuando no falta nada. */
export function datosDeReceta(
  edicion: EdicionDeReceta,
  nombreDe: (id: string) => string,
  unidadBaseDe?: UnidadBaseDe,
): DatosDeReceta {
  if (edicion.rinde === 'varios') return datosDeVarios(edicion, nombreDe, unidadBaseDe);
  const { articuloId, seHace } = edicion;
  return {
    articuloId: articuloId!,
    nombre: edicion.nombre.trim() || nombreDe(articuloId!),
    seHace,
    version: {
      ...comunesDe(edicion),
      diasDeVida: edicion.diasDeVida ? Number(edicion.diasDeVida) : null,
      renglones: edicion.renglones.map((renglon) => renglonDe(renglon, seHace, nombreDe)),
    },
  };
}

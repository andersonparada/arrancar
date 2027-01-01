import type {
  ClaseDeProducto,
  DatosDeReceta,
  ProductoDeReceta,
  Receta,
  Renglon,
  Rinde,
  SeHace,
  Version,
} from '../../servicios/recetas.api';
import { sinCeros } from '../cantidades';
import { diezDesdeMerma, mermaDesdeDiez } from './merma';

export interface ArticuloEditado {
  clave: number;
  articuloId: string | null;
  cantidad: string;
  unidadId: string | null;
  /** «De cada 10, ¿cuántos se pierden al limpiar?»; vacío es nada. */
  pierdeDeDiez: string;
}

export interface RenglonEditado {
  clave: number;
  /** Vacío toma el nombre del artículo principal. */
  nombre: string;
  veces: number;
  seEligeAlVender: boolean;
  sePuedeQuitar: boolean;
  /** El primero es el principal; los demás, sustitutos. */
  articulos: ArticuloEditado[];
}

export interface EdicionDeReceta {
  articuloId: string | null;
  nombre: string;
  seHace: SeHace;
  rendimiento: string;
  unidadId: string | null;
  manoDeObra: string;
  gastosIndirectos: string;
  diasDeVida: string;
  preparacion: string;
  renglones: RenglonEditado[];
  /** Lo demás solo cuenta cuando la receta da varios productos. */
  rinde: Rinde;
  /** La materia prima y sus sustitutos; su cantidad y unidad son las de la tanda (`rendimiento`, `unidadId`). */
  materia: RenglonEditado;
  productos: ProductoDeRecetaEditado[];
  /** El % que se aprovecha o, con materia que no se pesa, cuánta lleva una unidad del primer producto. */
  rendimientoNormal: string;
}

let siguiente = 0;
export const nuevaClave = (): number => ++siguiente;

export const articuloNuevo = (): ArticuloEditado => ({
  ...{ clave: nuevaClave(), articuloId: null, cantidad: '', unidadId: null, pierdeDeDiez: '' },
});

export const renglonNuevo = (): RenglonEditado => ({
  ...{ clave: nuevaClave(), nombre: '', veces: 1, seEligeAlVender: false, sePuedeQuitar: false },
  articulos: [articuloNuevo()],
});

export interface ProductoDeRecetaEditado {
  clave: number;
  articuloId: string | null;
  unidadId: string | null;
  clase: ClaseDeProducto;
  precio: string;
  sinIva: boolean;
  usarSiemprePrecio: boolean;
  diasDeVida: string;
}

export const productoDeRecetaNuevo = (clase: ClaseDeProducto = 'principal'): ProductoDeRecetaEditado => ({
  ...{ clave: nuevaClave(), articuloId: null, unidadId: null, clase, precio: '' },
  ...{ sinIva: false, usarSiemprePrecio: false, diasDeVida: '' },
});

export const recetaNueva = (): EdicionDeReceta => ({
  ...{ rinde: 'un_producto' as const, materia: renglonNuevo(), productos: [productoDeRecetaNuevo()] },
  rendimientoNormal: '',
  ...{ articuloId: null, nombre: '', seHace: 'por_lote', rendimiento: '', unidadId: null },
  ...{ manoDeObra: '', gastosIndirectos: '', diasDeVida: '', preparacion: '', renglones: [renglonNuevo()] },
});

/** La versión sobre la que se trabaja: el borrador si lo hay; si no, la última publicada. */
export const versionParaEditar = ({ versiones }: Receta): Version | null =>
  versiones.find((version) => version.estado === 'borrador') ?? versiones[0] ?? null;

function renglonEditado(renglon: Version['renglones'][number]): RenglonEditado {
  const ordenados = [...renglon.articulos].sort((a, b) => Number(b.principal) - Number(a.principal));
  return {
    ...{ clave: nuevaClave(), nombre: renglon.nombre, veces: renglon.veces },
    ...{ seEligeAlVender: renglon.seEligeAlVender, sePuedeQuitar: renglon.sePuedeQuitar },
    articulos: ordenados.map((a) => ({
      ...{ clave: nuevaClave(), articuloId: a.articuloId, unidadId: a.unidadId },
      ...{ cantidad: sinCeros(a.cantidad), pierdeDeDiez: diezDesdeMerma(a.mermaPorcentaje) },
    })),
  };
}

/** Cambiar qué sale: lo escrito se conserva; el ingrediente en blanco sobra cuando ya hay materia prima. */
export function conRinde(edicion: EdicionDeReceta, rinde: Rinde): EdicionDeReceta {
  const enBlanco = ({ articulos }: RenglonEditado) => articulos.every((a) => !a.articuloId && !a.cantidad);
  if (rinde === 'varios') {
    const renglones = edicion.renglones.filter((r) => !enBlanco(r));
    return { ...edicion, rinde, seHace: 'por_lote', renglones };
  }
  return { ...edicion, rinde, renglones: edicion.renglones.length ? edicion.renglones : [renglonNuevo()] };
}

const productoEditado = (p: NonNullable<Version['productos']>[number]): ProductoDeRecetaEditado => ({
  ...{ clave: nuevaClave(), articuloId: p.articuloId, unidadId: p.unidadId, clase: p.clase },
  precio: p.precioDeReferencia ? sinCeros(p.precioDeReferencia) : '',
  ...{ sinIva: p.sinIva, usarSiemprePrecio: p.usarSiemprePrecio },
  diasDeVida: p.diasDeVida === null ? '' : String(p.diasDeVida),
});

/** La materia prima, los demás ingredientes y los productos de una versión de varios. */
function deVariosEditado(version: Version) {
  const base = version.renglones.find((r) => r.esBase);
  return {
    materia: base ? renglonEditado(base) : renglonNuevo(),
    renglones: version.renglones.filter((r) => !r.esBase).map(renglonEditado),
    productos: (version.productos ?? []).map(productoEditado),
    rendimientoNormal: version.rendimientoNormal ? sinCeros(version.rendimientoNormal) : '',
  };
}

/** Los campos de la versión sobre la que se trabaja. */
function versionEditada(version: Version) {
  return {
    rendimiento: sinCeros(version.rendimiento),
    unidadId: version.unidadId,
    manoDeObra: version.manoDeObra && Number(version.manoDeObra) ? version.manoDeObra : '',
    gastosIndirectos: version.gastosIndirectos && Number(version.gastosIndirectos) ? version.gastosIndirectos : '',
    diasDeVida: version.diasDeVida === null ? '' : String(version.diasDeVida),
    preparacion: version.preparacion ?? '',
    renglones: version.renglones.map(renglonEditado),
  };
}

export function edicionDe(receta: Receta): EdicionDeReceta {
  const version = versionParaEditar(receta);
  const base = {
    ...{ ...recetaNueva(), rinde: receta.rinde ?? 'un_producto', articuloId: receta.articuloId },
    ...{ nombre: receta.nombre, seHace: receta.seHace },
  };
  if (!version) return base;
  const deVarios = base.rinde === 'varios' ? deVariosEditado(version) : {};
  return { ...base, ...versionEditada(version), ...deVarios };
}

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

function datosDeVarios(edicion: EdicionDeReceta, nombreDe: (id: string) => string): DatosDeReceta {
  const comunes = comunesDe(edicion);
  const renglones = edicion.renglones.map((renglon) => renglonDe(renglon, 'por_lote', nombreDe));
  return {
    ...{ articuloId: null, rinde: 'varios', seHace: 'por_lote' },
    nombre: edicion.nombre.trim() || `Despiece de ${nombreDe(edicion.materia.articulos[0]!.articuloId!)}`,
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
export function datosDeReceta(edicion: EdicionDeReceta, nombreDe: (id: string) => string): DatosDeReceta {
  if (edicion.rinde === 'varios') return datosDeVarios(edicion, nombreDe);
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

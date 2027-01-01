import { RecetaDeVariosProductos, RecetaInactiva } from './errores.js';
import type { ProductoDeVersion } from './productos.js';

export type SeHace = 'por_lote' | 'al_vender';

/** Un solo producto, o varios que salen a la vez de lo mismo (una res en cortes). */
export type Rinde = 'un_producto' | 'varios';

export interface DatosDeReceta {
  /** Nulo cuando da varios productos: cada uno va en la versión. */
  articuloId: string | null;
  rinde: Rinde;
  nombre: string;
  seHace: SeHace;
}

export interface Receta extends DatosDeReceta {
  id: string;
  copiadaDeId: string | null;
  activa: boolean;
}

export interface ArticuloDeRenglon {
  articuloId: string;
  /** Neta, por cada vez, en `unidadId`. */
  cantidad: string;
  unidadId: string;
  mermaPorcentaje: string;
  principal: boolean;
}

export interface Renglon {
  /** Se asigna al guardar. */
  id?: string;
  nombre: string;
  veces: number;
  seEligeAlVender: boolean;
  sePuedeQuitar: boolean;
  /** La materia prima de una receta de varios productos: de ella es la tanda. */
  esBase: boolean;
  articulos: ArticuloDeRenglon[];
}

export interface DatosDeVersion {
  rendimiento: string;
  unidadId: string;
  manoDeObra: string;
  gastosIndirectos: string;
  diasDeVida: number | null;
  preparacion: string | null;
  /** Con varios productos: % aprovechado, o cuánta materia prima lleva una unidad del primer principal. */
  rendimientoNormal: string | null;
  renglones: Renglon[];
  /** Vacío con un solo producto. */
  productos: ProductoDeVersion[];
}

export type EstadoDeVersion = 'borrador' | 'publicada';

export interface Version extends DatosDeVersion {
  id: string;
  recetaId: string;
  numero: number;
  estado: EstadoDeVersion;
  vigenteDesde: string | null;
}

/**
 * El artículo de una receta de un solo producto (lo es toda la que se hace al vender).
 * @throws RecetaDeVariosProductos con una de varios.
 */
export function articuloDe({ articuloId }: Pick<Receta, 'articuloId'>): string {
  if (articuloId === null) throw new RecetaDeVariosProductos();
  return articuloId;
}

/** Lo que produce: el artículo de la receta, o los de la versión cuando da varios. */
export const articulosProducidos = ({ articuloId }: Receta, { productos }: DatosDeVersion): string[] =>
  articuloId === null ? productos.map((producto) => producto.articuloId) : [articuloId];

export function exigirActiva({ activa }: Receta): void {
  if (!activa) throw new RecetaInactiva();
}

/** La publicada que rige en una fecha: la última con `vigenteDesde` anterior o igual. */
export function versionVigente(versiones: readonly Version[], fecha: string): Version | null {
  const vigentes = versiones.filter((v) => v.estado === 'publicada' && v.vigenteDesde! <= fecha);
  return vigentes.sort((a, b) => b.vigenteDesde!.localeCompare(a.vigenteDesde!))[0] ?? null;
}

export const borradorDe = (versiones: readonly Version[]): Version | null =>
  versiones.find((version) => version.estado === 'borrador') ?? null;

export const ultimaPublicada = (versiones: readonly Version[]): Version | null =>
  versionVigente(versiones, '9999-12-31');

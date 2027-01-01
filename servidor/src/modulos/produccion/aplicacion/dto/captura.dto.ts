import type { ClaseDeProducto } from '../../dominio/productos.js';
import type { Rinde } from '../../dominio/receta.js';
export interface BodegaDeCapturaDto {
  id: string;
  nombre: string;
}

export interface UltimaCapturaDto {
  recetaId: string;
  bodegaDeInsumosId: string;
  bodegaDeProductoId: string;
}

export interface RecetaParaAnotarDto {
  id: string;
  nombre: string;
  articuloNombre: string;
  rinde: Rinde;
}

/** Lo que se puede elegir al anotar un lote. */
export interface ParaAnotarDto {
  hoy: string;
  /** Las recetas activas por lote que ya rigen, por nombre. */
  recetas: RecetaParaAnotarDto[];
  bodegas: BodegaDeCapturaDto[];
  ultima: UltimaCapturaDto | null;
}

/** Un artículo que puede cubrir un ingrediente, con lo que debería salir de él para lo preparado. */
export interface OpcionDeIngredienteDto {
  articuloId: string;
  articuloNombre: string;
  cantidad: string;
  unidadId: string;
  unidadNombre: string;
  principal: boolean;
  /** Libras que pesa una unidad; nulo si no se pesa. Solo con varios productos. */
  librasPorUnidad?: string | null;
  /** Litros que caben en una unidad; nulo si no es de volumen. */
  litrosPorUnidad?: string | null;
}

/** Un producto que suele salir de una receta que da varios. */
export interface ProductoPropuestoDto {
  articuloId: string;
  articuloNombre: string;
  unidadId: string;
  unidadNombre: string;
  clase: ClaseDeProducto;
  llevaVencimiento: boolean;
  venceEl: string | null;
  librasPorUnidad?: string | null;
  /** Litros que caben en una unidad; nulo si no es de volumen. */
  litrosPorUnidad?: string | null;
}

/** Algo que no está en la receta y se puede anotar como salido. */
export interface OtroArticuloDto {
  articuloId: string;
  articuloNombre: string;
  unidadId: string;
  unidadNombre: string;
  llevaVencimiento: boolean;
  librasPorUnidad: string | null;
  litrosPorUnidad?: string | null;
}

export interface PropuestaDeLoteDto {
  recetaId: string;
  rinde: Rinde;
  fecha: string;
  /** Para cuántos se calculó. */
  preparada: string;
  rendimiento: string;
  unidadNombre: string;
  preparacion: string | null;
  ingredientes: { renglonId: string; nombre: string; esBase: boolean; opciones: OpcionDeIngredienteDto[] }[];
  /** Vacío con un solo producto. */
  productos: ProductoPropuestoDto[];
  /** Con varios productos y bodega elegida: lo que hay de la materia prima, en la unidad de la receta. */
  enBodega: { articuloId: string; cantidad: string }[];
  /** Con varios productos: lo demás que se puede agregar como salido, por nombre. */
  otrosArticulos: OtroArticuloDto[];
  /** Nulo si la empresa no suma sueldos ni gas, o si quien anota no ve costos. */
  gastos: { manoDeObra: string; gastosIndirectos: string } | null;
  pideCodigoDeLote: boolean;
  llevaVencimiento: boolean;
  /** El que sale de los días de vida de la receta. */
  venceEl: string | null;
}

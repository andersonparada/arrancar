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
}

export interface PropuestaDeLoteDto {
  recetaId: string;
  fecha: string;
  /** Para cuántos se calculó. */
  preparada: string;
  rendimiento: string;
  unidadNombre: string;
  preparacion: string | null;
  ingredientes: { renglonId: string; nombre: string; opciones: OpcionDeIngredienteDto[] }[];
  /** Nulo si la empresa no suma sueldos ni gas, o si quien anota no ve costos. */
  gastos: { manoDeObra: string; gastosIndirectos: string } | null;
  pideCodigoDeLote: boolean;
  llevaVencimiento: boolean;
  /** El que sale de los días de vida de la receta. */
  venceEl: string | null;
}

import type { DatosDeProducto } from '../../dominio/productos-de-cultivo.js';

/** Producto de un cultivo tal como lo ve el usuario en pantalla. */
export interface ProductoDeCultivoDto extends DatosDeProducto {
  id: string;
  articuloNombre: string;
  /** La unidad base del artículo: en ella se cuenta lo cosechado y la producción esperada. */
  unidadBaseNombre: string;
  destinoNombre: string | null;
  /** Tiene cosechas en ciclos sin cerrar: quitarlo se permite, con aviso (solo en la lista de un cultivo). */
  conCosechasAbiertas?: boolean;
}

/** Producto con su cultivo, para el Excel que lista los de todos los cultivos. */
export interface ProductoConCultivoDto extends ProductoDeCultivoDto {
  cultivoId: string;
  cultivoNombre: string;
}

/** Una fila del Excel de productos: el cultivo al que se agrega y los datos del producto. */
export interface SolicitudDeProductoConCultivo extends DatosDeProducto {
  cultivoId: string;
}

/** Lo que se recibe para guardar la lista completa de productos de un cultivo, ya validada en su forma. */
export interface SolicitudDeProductosDeCultivo {
  productos: DatosDeProducto[];
}

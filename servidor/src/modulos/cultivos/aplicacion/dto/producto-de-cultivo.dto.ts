import type { DatosDeProducto } from '../../dominio/productos-de-cultivo.js';

/** Producto de un cultivo tal como lo ve el usuario en pantalla. */
export interface ProductoDeCultivoDto extends DatosDeProducto {
  id: string;
  articuloNombre: string;
  destinoNombre: string | null;
}

/** Lo que se recibe para guardar la lista completa de productos de un cultivo, ya validada en su forma. */
export interface SolicitudDeProductosDeCultivo {
  productos: DatosDeProducto[];
}

import type { TipoDeProducto } from '../../dominio/producto.js';

/** Un artículo de Inventarios, lo justo para saber si un producto puede apuntarle. */
export interface ArticuloReferido {
  id: string;
  tipoDeInventario: string;
}

/** Otro producto de la empresa, para armar un combo. */
export interface ProductoReferido {
  id: string;
  tipo: TipoDeProducto;
  precioAlVender: boolean;
}

/**
 * Lo que un producto referencia fuera de Ventas y cobros. Se lee con la RLS de la empresa, así que lo que no se ve
 * no existe; el módulo de origen puede estar apagado y las tablas siguen ahí (`usaTablasDe`).
 */
export interface ReferenciasDeProducto {
  articulo(id: string): Promise<ArticuloReferido | null>;
  conceptoDeIngresoExiste(id: string): Promise<boolean>;
  productos(ids: readonly string[]): Promise<ProductoReferido[]>;
  /** Si el producto ya forma parte de algún combo de la empresa. */
  esComponenteDeCombo(id: string): Promise<boolean>;
  /** El nombre del artículo activo que se llama igual, sin distinguir mayúsculas ni tildes; nulo si no hay. */
  articuloActivoConNombre(nombre: string): Promise<string | null>;
}

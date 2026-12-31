import type { Producto, ProductoId } from '../../dominio/producto.js';

/** Guarda y recupera los productos para modificarlos. La seguridad por empresa (RLS) limita lo que se ve. */
export interface RepositorioProductos {
  buscar(id: ProductoId): Promise<Producto | null>;
  agregar(producto: Producto): Promise<void>;
  /** Guarda el producto y deja sus componentes tal como están en la entidad. */
  guardar(producto: Producto): Promise<void>;
  /** Quita el producto con sus componentes; si forma parte de otro combo o tiene ventas, la base lo impide. */
  eliminar(producto: Producto): Promise<void>;
  /** Si alguna línea de venta ya lo usó (sin importar el estado de la venta). */
  tieneVentas(id: ProductoId): Promise<boolean>;
  /** Los platillos hechos de ese artículo. */
  conArticulo(articuloId: string): Promise<Producto[]>;
}

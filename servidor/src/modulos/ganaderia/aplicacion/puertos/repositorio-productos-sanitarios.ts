import type { ProductoSanitario, ProductoSanitarioId } from '../../dominio/producto-sanitario.js';

/** Guarda y recupera los productos sanitarios para modificarlos. La seguridad por empresa (RLS) limita lo que se ve. */
export interface RepositorioProductosSanitarios {
  buscar(id: ProductoSanitarioId): Promise<ProductoSanitario | null>;
  agregar(productoSanitario: ProductoSanitario): Promise<void>;
  eliminar(productoSanitario: ProductoSanitario): Promise<void>;
  guardar(productoSanitario: ProductoSanitario): Promise<void>;
}

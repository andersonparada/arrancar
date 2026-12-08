import type { ProductoDto } from '../dto/producto.dto.js';

/** Lecturas para pantallas: devuelven datos planos, sin reconstruir entidades. */
export interface ConsultasProductos {
  listar(): Promise<ProductoDto[]>;
  /** @throws RecursoNoEncontrado si no existe o no es de la empresa. */
  obtener(productoId: string): Promise<ProductoDto>;
}

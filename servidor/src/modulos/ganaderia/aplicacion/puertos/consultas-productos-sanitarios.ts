import type { ProductoSanitarioDto } from '../dto/producto-sanitario.dto.js';

/** Lecturas para pantallas: devuelven datos planos, sin reconstruir entidades. */
export interface ConsultasProductosSanitarios {
  listar(): Promise<ProductoSanitarioDto[]>;
  /** @throws RecursoNoEncontrado si no existe o no es de la empresa. */
  obtener(productoSanitarioId: string): Promise<ProductoSanitarioDto>;
}

import { Identificador } from '../../../core/compartido/dominio/identificador.js';
import type { ProductoSanitarioDto } from '../../aplicacion/dto/producto-sanitario.dto.js';
import { ProductoSanitario } from '../../dominio/producto-sanitario.js';
import type { productosSanitarios } from './productos-sanitarios.tablas.js';

type Fila = typeof productosSanitarios.$inferSelect;

/** La fila con el nombre del artículo ligado, que sale de Inventarios. */
type FilaConArticulo = Fila & { articuloNombre: string | null };

/** Traduce entre la fila de la tabla, la entidad y lo que ve la pantalla. */
export const mapeadorDeProductoSanitario = {
  aEntidad({ id, empresaId, creadoEn, actualizadoEn, creadoPor, actualizadoPor, ...campos }: Fila): ProductoSanitario {
    return ProductoSanitario.reconstruir({
      ...campos,
      id: Identificador.desde(id),
      empresaId: Identificador.desde(empresaId),
    });
  },

  aFila(productoSanitario: ProductoSanitario): typeof productosSanitarios.$inferInsert {
    const { id, empresaId, ...datos } = productoSanitario.instantanea();
    return { ...datos, id: id.valor, empresaId: empresaId.valor };
  },

  aDto({
    empresaId,
    creadoEn,
    actualizadoEn,
    creadoPor,
    actualizadoPor,
    ...dto
  }: FilaConArticulo): ProductoSanitarioDto {
    return dto;
  },
};

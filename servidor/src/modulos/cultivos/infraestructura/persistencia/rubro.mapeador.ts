import { Identificador } from '../../../core/compartido/dominio/identificador.js';
import type { RubroDto } from '../../aplicacion/dto/rubro.dto.js';
import { Rubro } from '../../dominio/rubro.js';
import type { rubros } from './rubros.tablas.js';

type Fila = typeof rubros.$inferSelect;

/** Traduce entre la fila de la tabla, la entidad y lo que ve la pantalla. */
export const mapeadorDeRubro = {
  aEntidad({ id, empresaId, creadoEn, actualizadoEn, creadoPor, actualizadoPor, ...campos }: Fila): Rubro {
    return Rubro.reconstruir({
      ...campos,
      id: Identificador.desde(id),
      empresaId: Identificador.desde(empresaId),
    });
  },

  aFila(rubro: Rubro): typeof rubros.$inferInsert {
    const { id, empresaId, ...datos } = rubro.instantanea();
    return { ...datos, id: id.valor, empresaId: empresaId.valor };
  },

  aDto({ empresaId, creadoEn, actualizadoEn, creadoPor, actualizadoPor, ...dto }: Fila): RubroDto {
    return dto;
  },
};

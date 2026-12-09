import { Identificador } from '../../../core/compartido/dominio/identificador.js';
import type { VariedadDto } from '../../aplicacion/dto/variedad.dto.js';
import { Variedad } from '../../dominio/variedad.js';
import type { variedades } from './variedades.tablas.js';

type Fila = typeof variedades.$inferSelect;

/** Traduce entre la fila de la tabla, la entidad y lo que ve la pantalla. */
export const mapeadorDeVariedad = {
  aEntidad({ id, empresaId, cultivoId, nombre, activo }: Fila): Variedad {
    return Variedad.reconstruir({
      id: Identificador.desde(id),
      empresaId: Identificador.desde(empresaId),
      cultivoId: Identificador.desde(cultivoId),
      nombre,
      activo,
    });
  },

  aFila(variedad: Variedad): typeof variedades.$inferInsert {
    const { id, empresaId, cultivoId, ...datos } = variedad.instantanea();
    return { ...datos, id: id.valor, empresaId: empresaId.valor, cultivoId: cultivoId.valor };
  },

  aDto({ id, cultivoId, nombre, activo }: Fila): VariedadDto {
    return { id, cultivoId, nombre, activo };
  },
};

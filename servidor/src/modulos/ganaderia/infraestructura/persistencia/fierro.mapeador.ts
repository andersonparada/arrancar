import { Identificador } from '../../../core/compartido/dominio/identificador.js';
import type { FierroDto } from '../../aplicacion/dto/fierro.dto.js';
import { Fierro } from '../../dominio/fierro.js';
import type { fierros } from './fierros.tablas.js';

type Fila = typeof fierros.$inferSelect;

/** Traduce entre la fila de la tabla, la entidad y lo que ve la pantalla. */
export const mapeadorDeFierro = {
  aEntidad({ id, empresaId, creadoEn, actualizadoEn, creadoPor, actualizadoPor, ...campos }: Fila): Fierro {
    return Fierro.reconstruir({
      ...campos,
      id: Identificador.desde(id),
      empresaId: Identificador.desde(empresaId),
    });
  },

  aFila(fierro: Fierro): typeof fierros.$inferInsert {
    const { id, empresaId, ...datos } = fierro.instantanea();
    return { ...datos, id: id.valor, empresaId: empresaId.valor };
  },

  aDto({ empresaId, creadoEn, actualizadoEn, creadoPor, actualizadoPor, ...dto }: Fila): FierroDto {
    return dto;
  },
};

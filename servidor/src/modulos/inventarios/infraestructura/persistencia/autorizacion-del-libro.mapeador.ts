import { Identificador } from '../../../core/compartido/dominio/identificador.js';
import type { AutorizacionDelLibroDto } from '../../aplicacion/dto/autorizacion-del-libro.dto.js';
import { AutorizacionDelLibro } from '../../dominio/autorizacion-del-libro.js';
import type { autorizacionesDelLibro } from './autorizaciones-del-libro.tablas.js';

type Fila = typeof autorizacionesDelLibro.$inferSelect;

/** Traduce entre la fila de la tabla, la entidad y lo que ve la pantalla. */
export const mapeadorDeAutorizacionDelLibro = {
  aEntidad({
    id,
    empresaId,
    creadoEn,
    actualizadoEn,
    creadoPor,
    actualizadoPor,
    ...campos
  }: Fila): AutorizacionDelLibro {
    return AutorizacionDelLibro.reconstruir({
      ...campos,
      id: Identificador.desde(id),
      empresaId: Identificador.desde(empresaId),
    });
  },

  aFila(autorizacionDelLibro: AutorizacionDelLibro): typeof autorizacionesDelLibro.$inferInsert {
    const { id, empresaId, ...datos } = autorizacionDelLibro.instantanea();
    return { ...datos, id: id.valor, empresaId: empresaId.valor };
  },

  aDto({ empresaId, creadoEn, actualizadoEn, creadoPor, actualizadoPor, ...dto }: Fila): AutorizacionDelLibroDto {
    return dto;
  },
};

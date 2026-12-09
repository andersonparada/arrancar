import { Identificador } from '../../../core/compartido/dominio/identificador.js';
import type { DestinoDto } from '../../aplicacion/dto/destino.dto.js';
import { Destino } from '../../dominio/destino.js';
import type { destinos } from './destinos.tablas.js';

type Fila = typeof destinos.$inferSelect;

/** Traduce entre la fila de la tabla, la entidad y lo que ve la pantalla. */
export const mapeadorDeDestino = {
  aEntidad({ id, empresaId, creadoEn, actualizadoEn, creadoPor, actualizadoPor, ...campos }: Fila): Destino {
    return Destino.reconstruir({
      ...campos,
      id: Identificador.desde(id),
      empresaId: Identificador.desde(empresaId),
    });
  },

  aFila(destino: Destino): typeof destinos.$inferInsert {
    const { id, empresaId, ...datos } = destino.instantanea();
    return { ...datos, id: id.valor, empresaId: empresaId.valor };
  },

  aDto({ empresaId, creadoEn, actualizadoEn, creadoPor, actualizadoPor, ...dto }: Fila): DestinoDto {
    return dto;
  },
};

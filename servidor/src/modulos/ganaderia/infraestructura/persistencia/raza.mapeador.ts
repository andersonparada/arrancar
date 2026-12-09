import { Identificador } from '../../../core/compartido/dominio/identificador.js';
import type { RazaDto } from '../../aplicacion/dto/raza.dto.js';
import { Raza } from '../../dominio/raza.js';
import type { razas } from './razas.tablas.js';

type Fila = typeof razas.$inferSelect;

/** Traduce entre la fila de la tabla, la entidad y lo que ve la pantalla. */
export const mapeadorDeRaza = {
  aEntidad({ id, empresaId, creadoEn, actualizadoEn, creadoPor, actualizadoPor, ...campos }: Fila): Raza {
    return Raza.reconstruir({
      ...campos,
      id: Identificador.desde(id),
      empresaId: Identificador.desde(empresaId),
    });
  },

  aFila(raza: Raza): typeof razas.$inferInsert {
    const { id, empresaId, ...datos } = raza.instantanea();
    return { ...datos, id: id.valor, empresaId: empresaId.valor };
  },

  aDto({ empresaId, creadoEn, actualizadoEn, creadoPor, actualizadoPor, ...dto }: Fila): RazaDto {
    return dto;
  },
};

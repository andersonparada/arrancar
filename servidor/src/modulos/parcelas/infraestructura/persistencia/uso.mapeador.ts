import { Identificador } from '../../../core/compartido/dominio/identificador.js';
import type { UsoDto } from '../../aplicacion/dto/uso.dto.js';
import { Uso } from '../../dominio/uso.js';
import type { usos } from './usos.tablas.js';

type Fila = typeof usos.$inferSelect;

/** Traduce entre la fila de la tabla, la entidad y lo que ve la pantalla. */
export const mapeadorDeUso = {
  aEntidad({ id, empresaId, creadoEn, actualizadoEn, creadoPor, actualizadoPor, ...campos }: Fila): Uso {
    return Uso.reconstruir({ ...campos, id: Identificador.desde(id), empresaId: Identificador.desde(empresaId) });
  },

  aFila(uso: Uso): typeof usos.$inferInsert {
    const { id, empresaId, ...datos } = uso.instantanea();
    return { ...datos, id: id.valor, empresaId: empresaId.valor };
  },

  /** Sin avisos: los calcula la consulta con toda la línea de tiempo de la parcela. */
  aDto(fila: Fila): UsoDto {
    return {
      id: fila.id,
      parcelaId: fila.parcelaId,
      uso: fila.uso,
      detalle: fila.detalle,
      desde: fila.desde,
      hasta: fila.hasta,
      licenciaInab: fila.licenciaInab,
      contratoId: fila.contratoId,
      observaciones: fila.observaciones,
      avisos: [],
    };
  },
};

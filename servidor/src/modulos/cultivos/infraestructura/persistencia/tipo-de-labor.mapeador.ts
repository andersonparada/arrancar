import { Identificador } from '../../../core/compartido/dominio/identificador.js';
import type { TipoDeLaborDto } from '../../aplicacion/dto/tipo-de-labor.dto.js';
import { TipoDeLabor } from '../../dominio/tipo-de-labor.js';
import type { tiposDeLabor } from './tipos-de-labor.tablas.js';

type Fila = typeof tiposDeLabor.$inferSelect;

/** Traduce entre la fila de la tabla, la entidad y lo que ve la pantalla. */
export const mapeadorDeTipoDeLabor = {
  aEntidad({ id, empresaId, creadoEn, actualizadoEn, creadoPor, actualizadoPor, ...campos }: Fila): TipoDeLabor {
    return TipoDeLabor.reconstruir({
      ...campos,
      id: Identificador.desde(id),
      empresaId: Identificador.desde(empresaId),
    });
  },

  aFila(tipoDeLabor: TipoDeLabor): typeof tiposDeLabor.$inferInsert {
    const { id, empresaId, ...datos } = tipoDeLabor.instantanea();
    return { ...datos, id: id.valor, empresaId: empresaId.valor };
  },

  aDto({
    empresaId,
    creadoEn,
    actualizadoEn,
    creadoPor,
    actualizadoPor,
    ...dto
  }: Fila & Pick<TipoDeLaborDto, 'rubroNombre'>): TipoDeLaborDto {
    return dto;
  },
};

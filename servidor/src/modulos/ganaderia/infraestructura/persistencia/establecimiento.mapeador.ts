import { Identificador } from '../../../core/compartido/dominio/identificador.js';
import type { EstablecimientoDto } from '../../aplicacion/dto/establecimiento.dto.js';
import { Establecimiento } from '../../dominio/establecimiento.js';
import type { establecimientos } from './establecimientos.tablas.js';

type Fila = typeof establecimientos.$inferSelect;

/** La fila con el nombre de su localidad, que sale de Empresas. */
type FilaConLocalidad = Fila & { localidadNombre: string };

/** Traduce entre la fila de la tabla, la entidad y lo que ve la pantalla. */
export const mapeadorDeEstablecimiento = {
  aEntidad({ id, empresaId, creadoEn, actualizadoEn, creadoPor, actualizadoPor, ...campos }: Fila): Establecimiento {
    return Establecimiento.reconstruir({
      ...campos,
      id: Identificador.desde(id),
      empresaId: Identificador.desde(empresaId),
    });
  },

  aFila(establecimiento: Establecimiento): typeof establecimientos.$inferInsert {
    const { id, empresaId, ...datos } = establecimiento.instantanea();
    return { ...datos, id: id.valor, empresaId: empresaId.valor };
  },

  aDto({
    empresaId,
    creadoEn,
    actualizadoEn,
    creadoPor,
    actualizadoPor,
    ...dto
  }: FilaConLocalidad): EstablecimientoDto {
    return dto;
  },
};

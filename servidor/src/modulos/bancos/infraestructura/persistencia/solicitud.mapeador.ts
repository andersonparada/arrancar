import type { SolicitudDto } from '../../aplicacion/dto/solicitud.dto.js';
import type { Solicitud } from '../../dominio/solicitud.js';
import type { solicitudes } from './solicitudes.tablas.js';

type Fila = typeof solicitudes.$inferSelect;

/** Traduce entre la entidad, la fila de la tabla y lo que ve la pantalla. */
export const mapeadorDeSolicitud = {
  aFila(solicitud: Solicitud): typeof solicitudes.$inferInsert {
    const { id, empresaId, ...datos } = solicitud.instantanea();
    return { ...datos, id: id.valor, empresaId: empresaId.valor };
  },

  aDto({
    empresaId,
    beneficiarioParaComparar,
    creadoEn,
    actualizadoEn,
    creadoPor,
    actualizadoPor,
    ...fila
  }: Fila): SolicitudDto {
    return {
      ...fila,
      resueltaEn: fila.resueltaEn?.toISOString() ?? null,
      ejecutadaEn: fila.ejecutadaEn?.toISOString() ?? null,
    };
  },
};

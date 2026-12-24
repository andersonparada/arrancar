import { Identificador } from '../../../core/compartido/dominio/identificador.js';
import type { SolicitudDto } from '../../aplicacion/dto/solicitud.dto.js';
import { Solicitud } from '../../dominio/solicitud.js';
import type { solicitudes } from './solicitudes.tablas.js';

type Fila = typeof solicitudes.$inferSelect;

/** Traduce entre la entidad, la fila de la tabla y lo que ve la pantalla. */
export const mapeadorDeSolicitud = {
  /** `creado_por` (quien solicitó) lo pone la base con el usuario de la transacción: la entidad no lo escribe. */
  aFila(solicitud: Solicitud): typeof solicitudes.$inferInsert {
    const { id, empresaId, solicitadaPor: _solicitadaPor, ...datos } = solicitud.instantanea();
    return { ...datos, id: id.valor, empresaId: empresaId.valor };
  },

  aEntidad({
    id,
    empresaId,
    beneficiarioParaComparar: _comparable,
    creadoEn: _creadoEn,
    actualizadoEn: _actualizadoEn,
    creadoPor,
    actualizadoPor: _actualizadoPor,
    ...fila
  }: Fila): Solicitud {
    return Solicitud.reconstruir({
      ...fila,
      aprobacionesRequeridas: fila.aprobacionesRequeridas === 2 ? 2 : 1,
      id: Identificador.desde(id),
      empresaId: Identificador.desde(empresaId),
      solicitadaPor: creadoPor,
    });
  },

  aDto({
    empresaId,
    beneficiarioParaComparar,
    creadoEn,
    actualizadoEn,
    creadoPor,
    actualizadoPor,
    ...fila
  }: Fila & { terceroNombre: string | null }): SolicitudDto {
    return {
      ...fila,
      resueltaEn: fila.resueltaEn?.toISOString() ?? null,
      ejecutadaEn: fila.ejecutadaEn?.toISOString() ?? null,
    };
  },
};

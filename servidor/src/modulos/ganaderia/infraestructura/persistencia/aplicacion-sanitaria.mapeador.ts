import { Identificador } from '../../../core/compartido/dominio/identificador.js';
import { AplicacionSanitaria } from '../../dominio/aplicacion-sanitaria.js';
import type { aplicaciones } from './aplicaciones.tablas.js';

type Fila = typeof aplicaciones.$inferSelect;

/** Traduce entre la fila de la tabla y la entidad; lo que ve la pantalla lo arman las consultas. */
export const mapeadorDeAplicacion = {
  aEntidad({
    id,
    empresaId,
    creadoEn,
    actualizadoEn,
    creadoPor,
    actualizadoPor,
    ...campos
  }: Fila): AplicacionSanitaria {
    return AplicacionSanitaria.reconstruir({
      ...campos,
      id: Identificador.desde(id),
      empresaId: Identificador.desde(empresaId),
    });
  },

  aFila(aplicacion: AplicacionSanitaria): typeof aplicaciones.$inferInsert {
    const { id, empresaId, ...datos } = aplicacion.instantanea();
    return { ...datos, id: id.valor, empresaId: empresaId.valor };
  },
};

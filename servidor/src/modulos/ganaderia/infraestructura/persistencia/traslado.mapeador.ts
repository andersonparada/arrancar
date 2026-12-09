import { Identificador } from '../../../core/compartido/dominio/identificador.js';
import { Traslado } from '../../dominio/traslado.js';
import type { traslados } from './traslados.tablas.js';

type Fila = typeof traslados.$inferSelect;

/** Traduce entre la fila de la tabla y la entidad; lo que ve la pantalla lo arman las consultas. */
export const mapeadorDeTraslado = {
  aEntidad({ id, empresaId, creadoEn, actualizadoEn, creadoPor, actualizadoPor, ...campos }: Fila): Traslado {
    return Traslado.reconstruir({
      ...campos,
      id: Identificador.desde(id),
      empresaId: Identificador.desde(empresaId),
    });
  },

  aFila(traslado: Traslado): typeof traslados.$inferInsert {
    const { id, empresaId, ...datos } = traslado.instantanea();
    return { ...datos, id: id.valor, empresaId: empresaId.valor };
  },
};

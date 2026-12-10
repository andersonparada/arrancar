import { Identificador } from '../../../core/compartido/dominio/identificador.js';
import { Lote } from '../../dominio/lote.js';
import type { lotes } from './lotes.tablas.js';

type Fila = typeof lotes.$inferSelect;

/** Traduce entre la fila de la tabla y la entidad; lo que ve la pantalla lo arman las consultas. */
export const mapeadorDeLote = {
  aEntidad({ id, empresaId, creadoEn, actualizadoEn, creadoPor, actualizadoPor, ...campos }: Fila): Lote {
    return Lote.reconstruir({
      ...campos,
      id: Identificador.desde(id),
      empresaId: Identificador.desde(empresaId),
    });
  },

  aFila(lote: Lote): typeof lotes.$inferInsert {
    const { id, empresaId, ...datos } = lote.instantanea();
    return { ...datos, id: id.valor, empresaId: empresaId.valor };
  },
};

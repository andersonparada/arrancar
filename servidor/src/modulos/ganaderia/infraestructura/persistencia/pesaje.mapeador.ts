import { Identificador } from '../../../core/compartido/dominio/identificador.js';
import { Pesaje } from '../../dominio/pesaje.js';
import { PesajeDeLote } from '../../dominio/pesaje-de-lote.js';
import type { pesajes, pesajesDeLote } from './pesajes.tablas.js';

type Fila = typeof pesajes.$inferSelect;
type FilaDeLote = typeof pesajesDeLote.$inferSelect;

/** Traduce entre la fila de la tabla y la entidad; lo que ve la pantalla lo arman las consultas. */
export const mapeadorDePesaje = {
  aEntidad({ id, empresaId, creadoEn, actualizadoEn, creadoPor, actualizadoPor, ...campos }: Fila): Pesaje {
    return Pesaje.reconstruir({
      ...campos,
      id: Identificador.desde(id),
      empresaId: Identificador.desde(empresaId),
    });
  },

  aFila(pesaje: Pesaje): typeof pesajes.$inferInsert {
    const { id, empresaId, ...datos } = pesaje.instantanea();
    return { ...datos, id: id.valor, empresaId: empresaId.valor };
  },
};

export const mapeadorDePesajeDeLote = {
  aEntidad({ id, empresaId, creadoEn, actualizadoEn, creadoPor, actualizadoPor, ...campos }: FilaDeLote): PesajeDeLote {
    return PesajeDeLote.reconstruir({
      ...campos,
      id: Identificador.desde(id),
      empresaId: Identificador.desde(empresaId),
    });
  },

  aFila(pesaje: PesajeDeLote): typeof pesajesDeLote.$inferInsert {
    const { id, empresaId, ...datos } = pesaje.instantanea();
    return { ...datos, id: id.valor, empresaId: empresaId.valor };
  },
};

import { Identificador } from '../../../core/compartido/dominio/identificador.js';
import { Suministro } from '../../dominio/suministro.js';
import type { suministros } from './suministros.tablas.js';

type Fila = typeof suministros.$inferSelect;

/** Traduce entre la fila de la tabla y la entidad; lo que ve la pantalla lo arman las consultas. */
export const mapeadorDeSuministro = {
  aEntidad({ id, empresaId, creadoEn, actualizadoEn, creadoPor, actualizadoPor, ...campos }: Fila): Suministro {
    return Suministro.reconstruir({
      ...campos,
      id: Identificador.desde(id),
      empresaId: Identificador.desde(empresaId),
    });
  },

  aFila(suministro: Suministro): typeof suministros.$inferInsert {
    const { id, empresaId, ...datos } = suministro.instantanea();
    return { ...datos, id: id.valor, empresaId: empresaId.valor };
  },
};

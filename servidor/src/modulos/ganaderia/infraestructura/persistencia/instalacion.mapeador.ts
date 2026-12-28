import { Identificador } from '../../../core/compartido/dominio/identificador.js';
import { Instalacion } from '../../dominio/instalacion.js';
import type { instalaciones } from './instalaciones.tablas.js';

type Fila = typeof instalaciones.$inferSelect;

/** Traduce entre la fila de la tabla y la entidad; lo que ve la pantalla lo arman las consultas. */
export const mapeadorDeInstalacion = {
  aEntidad({ id, empresaId, creadoEn, actualizadoEn, creadoPor, actualizadoPor, ...campos }: Fila): Instalacion {
    return Instalacion.reconstruir({
      ...campos,
      id: Identificador.desde(id),
      empresaId: Identificador.desde(empresaId),
    });
  },

  aFila(instalacion: Instalacion): typeof instalaciones.$inferInsert {
    const { id, empresaId, ...datos } = instalacion.instantanea();
    return { ...datos, id: id.valor, empresaId: empresaId.valor };
  },
};

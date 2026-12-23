import { Identificador } from '../../../core/compartido/dominio/identificador.js';
import { Cuadrilla } from '../../dominio/cuadrillas/cuadrilla.js';
import type { cuadrillas } from './cuadrillas.tablas.js';

type Fila = typeof cuadrillas.$inferSelect;

export const mapeadorDeCuadrilla = {
  aEntidad({ id, empresaId, cuentaId, creadoEn, actualizadoEn, creadoPor, actualizadoPor, ...campos }: Fila) {
    return Cuadrilla.reconstruir({
      ...campos,
      id: Identificador.desde(id),
      empresaId: Identificador.desde(empresaId),
    });
  },

  aFila(cuadrilla: Cuadrilla): typeof cuadrillas.$inferInsert {
    const { id, empresaId, ...datos } = cuadrilla.instantanea();
    return { ...datos, id: id.valor, empresaId: empresaId.valor };
  },

  /** Sin quién es la cuadrilla: su empresa y su clase no se reescriben (§39.8). */
  aCambios(cuadrilla: Cuadrilla) {
    const { id, empresaId, clase, ...datos } = cuadrilla.instantanea();
    return datos;
  },
};

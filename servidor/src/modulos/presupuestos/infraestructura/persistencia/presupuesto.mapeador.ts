import { Identificador } from '../../../core/compartido/dominio/identificador.js';
import type { PresupuestoDto } from '../../aplicacion/dto/presupuesto.dto.js';
import { Presupuesto } from '../../dominio/presupuesto.js';
import type { presupuestos } from './presupuestos.tablas.js';

type Fila = typeof presupuestos.$inferSelect;

/** Traduce entre la fila de la tabla, la entidad y lo que ve la pantalla. */
export const mapeadorDePresupuesto = {
  aEntidad({ id, empresaId, creadoEn, actualizadoEn, creadoPor, actualizadoPor, ...campos }: Fila): Presupuesto {
    return Presupuesto.reconstruir({
      ...campos,
      id: Identificador.desde(id),
      empresaId: Identificador.desde(empresaId),
    });
  },

  aFila(presupuesto: Presupuesto): typeof presupuestos.$inferInsert {
    const { id, empresaId, ...datos } = presupuesto.instantanea();
    return { ...datos, id: id.valor, empresaId: empresaId.valor };
  },

  aDto({ empresaId, creadoEn, actualizadoEn, creadoPor, actualizadoPor, aprobadoEn, ...fila }: Fila): PresupuestoDto {
    return { ...fila, aprobadoEn: aprobadoEn?.toISOString() ?? null };
  },
};

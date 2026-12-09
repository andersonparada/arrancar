import { Identificador } from '../../../core/compartido/dominio/identificador.js';
import { Diagnostico } from '../../dominio/diagnostico.js';
import { Parto } from '../../dominio/parto.js';
import { Servicio } from '../../dominio/servicio.js';
import type { partos } from './partos.tablas.js';
import type { diagnosticos, servicios } from './servicios.tablas.js';

type FilaDeServicio = typeof servicios.$inferSelect;
type FilaDeDiagnostico = typeof diagnosticos.$inferSelect;
type FilaDeParto = typeof partos.$inferSelect;

/** Traduce entre la fila de la tabla y la entidad; lo que ve la pantalla lo arman las consultas. */
export const mapeadorDeServicio = {
  aEntidad({ id, empresaId, creadoEn, actualizadoEn, creadoPor, actualizadoPor, ...campos }: FilaDeServicio): Servicio {
    return Servicio.reconstruir({
      ...campos,
      id: Identificador.desde(id),
      empresaId: Identificador.desde(empresaId),
    });
  },

  aFila(servicio: Servicio): typeof servicios.$inferInsert {
    const { id, empresaId, ...datos } = servicio.instantanea();
    return { ...datos, id: id.valor, empresaId: empresaId.valor };
  },
};

export const mapeadorDeDiagnostico = {
  aEntidad({
    id,
    empresaId,
    creadoEn,
    actualizadoEn,
    creadoPor,
    actualizadoPor,
    ...campos
  }: FilaDeDiagnostico): Diagnostico {
    return Diagnostico.reconstruir({
      ...campos,
      id: Identificador.desde(id),
      empresaId: Identificador.desde(empresaId),
    });
  },

  aFila(diagnostico: Diagnostico): typeof diagnosticos.$inferInsert {
    const { id, empresaId, ...datos } = diagnostico.instantanea();
    return { ...datos, id: id.valor, empresaId: empresaId.valor };
  },
};

export const mapeadorDeParto = {
  aEntidad({ id, empresaId, creadoEn, actualizadoEn, creadoPor, actualizadoPor, ...campos }: FilaDeParto): Parto {
    return Parto.reconstruir({
      ...campos,
      id: Identificador.desde(id),
      empresaId: Identificador.desde(empresaId),
    });
  },

  aFila(parto: Parto): typeof partos.$inferInsert {
    const { id, empresaId, ...datos } = parto.instantanea();
    return { ...datos, id: id.valor, empresaId: empresaId.valor };
  },
};

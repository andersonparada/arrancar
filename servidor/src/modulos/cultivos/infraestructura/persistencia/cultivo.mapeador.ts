import { Identificador } from '../../../core/compartido/dominio/identificador.js';
import type { CultivoDto } from '../../aplicacion/dto/cultivo.dto.js';
import { Cultivo } from '../../dominio/cultivo.js';
import { clasesDeCicloDelCultivo } from '../../dominio/reglas-de-clase.js';
import type { cultivos } from './cultivos.tablas.js';

type Fila = typeof cultivos.$inferSelect;

/** Traduce entre la fila de la tabla, la entidad y lo que ve la pantalla. */
export const mapeadorDeCultivo = {
  aEntidad({ id, empresaId, creadoEn, actualizadoEn, creadoPor, actualizadoPor, ...campos }: Fila): Cultivo {
    return Cultivo.reconstruir({
      ...campos,
      id: Identificador.desde(id),
      empresaId: Identificador.desde(empresaId),
    });
  },

  aFila(cultivo: Cultivo): typeof cultivos.$inferInsert {
    const { id, empresaId, ...datos } = cultivo.instantanea();
    return { ...datos, id: id.valor, empresaId: empresaId.valor };
  },

  aDto({ empresaId, creadoEn, actualizadoEn, creadoPor, actualizadoPor, ...dto }: Fila): CultivoDto {
    return { ...dto, clasesDeCiclo: clasesDeCicloDelCultivo(dto) };
  },
};

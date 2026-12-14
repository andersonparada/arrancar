import { Identificador } from '../../../core/compartido/dominio/identificador.js';
import type { FiestaLocalDto } from '../../aplicacion/dto/fiesta-local.dto.js';
import { FiestaLocal } from '../../dominio/fiesta-local.js';
import type { fiestasLocales } from './fiestas-locales.tablas.js';

type Fila = typeof fiestasLocales.$inferSelect;
type FilaConLocalidad = Fila & { localidadNombre: string };

/** Traduce entre la fila de la tabla, la entidad y lo que ve la pantalla. */
export const mapeadorDeFiestaLocal = {
  aEntidad({ id, empresaId, creadoEn, actualizadoEn, creadoPor, actualizadoPor, ...campos }: Fila): FiestaLocal {
    return FiestaLocal.reconstruir({
      ...campos,
      id: Identificador.desde(id),
      empresaId: Identificador.desde(empresaId),
    });
  },

  aFila(fiestaLocal: FiestaLocal): typeof fiestasLocales.$inferInsert {
    const { id, empresaId, ...datos } = fiestaLocal.instantanea();
    return { ...datos, id: id.valor, empresaId: empresaId.valor };
  },

  aDto({ empresaId, creadoEn, actualizadoEn, creadoPor, actualizadoPor, ...dto }: FilaConLocalidad): FiestaLocalDto {
    return dto;
  },
};

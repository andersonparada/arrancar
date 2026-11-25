import { Identificador } from '../../../core/compartido/dominio/identificador.js';
import type { CuotaDeRentaDto } from '../../aplicacion/dto/cuota.dto.js';
import { CuotaDeRenta } from '../../dominio/cuota-de-renta.js';
import type { cuotasDeRenta } from './cuotas-de-renta.tablas.js';

type Fila = typeof cuotasDeRenta.$inferSelect;

/** Traduce entre la fila de la tabla, la entidad y lo que ve la pantalla. */
export const mapeadorDeCuota = {
  aEntidad({ id, empresaId, contratoId, creadoEn, actualizadoEn, creadoPor, actualizadoPor, ...campos }: Fila) {
    return CuotaDeRenta.reconstruir({
      ...campos,
      id: Identificador.desde(id),
      empresaId: Identificador.desde(empresaId),
      contratoId: Identificador.desde(contratoId),
    });
  },

  aFila(cuota: CuotaDeRenta): typeof cuotasDeRenta.$inferInsert {
    const { id, empresaId, contratoId, ...datos } = cuota.instantanea();
    return { ...datos, id: id.valor, empresaId: empresaId.valor, contratoId: contratoId.valor };
  },

  aDto(fila: Fila): CuotaDeRentaDto {
    const { empresaId, creadoEn, actualizadoEn, creadoPor, actualizadoPor, marcadaPor, marcadaEn, ...campos } = fila;
    return { ...campos, marcadaEn: marcadaEn?.toISOString() ?? null };
  },
};

import { Identificador } from '../../../core/compartido/dominio/identificador.js';
import type { MedioDePagoDto } from '../../aplicacion/dto/medio-de-pago.dto.js';
import { MedioDePago } from '../../dominio/medio-de-pago.js';
import type { mediosDePago } from './catalogos-de-caja.tablas.js';

type Fila = typeof mediosDePago.$inferSelect;

/** Traduce entre la fila de la tabla, la entidad y lo que ve la pantalla. */
export const mapeadorDeMedioDePago = {
  aEntidad({ id, empresaId, creadoEn, actualizadoEn, creadoPor, actualizadoPor, ...campos }: Fila): MedioDePago {
    return MedioDePago.reconstruir({
      ...campos,
      id: Identificador.desde(id),
      empresaId: Identificador.desde(empresaId),
    });
  },

  aFila(medioDePago: MedioDePago): typeof mediosDePago.$inferInsert {
    const { id, empresaId, ...datos } = medioDePago.instantanea();
    return { ...datos, id: id.valor, empresaId: empresaId.valor };
  },

  aDto({ empresaId, creadoEn, actualizadoEn, creadoPor, actualizadoPor, ...dto }: Fila): MedioDePagoDto {
    return dto;
  },
};

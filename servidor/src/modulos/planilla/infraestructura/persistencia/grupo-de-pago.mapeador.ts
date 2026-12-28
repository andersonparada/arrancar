import { Identificador } from '../../../core/compartido/dominio/identificador.js';
import type { GrupoDePagoDto } from '../../aplicacion/dto/grupo-de-pago.dto.js';
import { diaDeDescansoDe } from '../../dominio/calculo/calendario-de-calculo.js';
import { GrupoDePago } from '../../dominio/grupo-de-pago.js';
import type { gruposDePago } from './grupos-de-pago.tablas.js';

type Fila = typeof gruposDePago.$inferSelect;

/** Traduce entre la fila de la tabla, la entidad y lo que ve la pantalla. */
export const mapeadorDeGrupoDePago = {
  aEntidad({ id, empresaId, creadoEn, actualizadoEn, creadoPor, actualizadoPor, ...campos }: Fila): GrupoDePago {
    return GrupoDePago.reconstruir({
      ...campos,
      id: Identificador.desde(id),
      empresaId: Identificador.desde(empresaId),
    });
  },

  aFila(grupoDePago: GrupoDePago): typeof gruposDePago.$inferInsert {
    const { id, empresaId, ...datos } = grupoDePago.instantanea();
    return { ...datos, id: id.valor, empresaId: empresaId.valor };
  },

  aDto({ empresaId, creadoEn, actualizadoEn, creadoPor, actualizadoPor, ...dto }: Fila): GrupoDePagoDto {
    return { ...dto, diaDeDescanso: diaDeDescansoDe(dto.fechaAncla) };
  },
};

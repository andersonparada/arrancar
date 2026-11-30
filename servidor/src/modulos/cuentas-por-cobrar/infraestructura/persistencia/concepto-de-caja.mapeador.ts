import { Identificador } from '../../../core/compartido/dominio/identificador.js';
import type { ConceptoDeCajaDto } from '../../aplicacion/dto/concepto-de-caja.dto.js';
import { ConceptoDeCaja } from '../../dominio/concepto-de-caja.js';
import type { conceptosDeCaja } from './catalogos-de-caja.tablas.js';

type Fila = typeof conceptosDeCaja.$inferSelect;

/** Traduce entre la fila de la tabla, la entidad y lo que ve la pantalla. */
export const mapeadorDeConceptoDeCaja = {
  aEntidad({ id, empresaId, creadoEn, actualizadoEn, creadoPor, actualizadoPor, ...campos }: Fila): ConceptoDeCaja {
    return ConceptoDeCaja.reconstruir({
      ...campos,
      id: Identificador.desde(id),
      empresaId: Identificador.desde(empresaId),
    });
  },

  aFila(conceptoDeCaja: ConceptoDeCaja): typeof conceptosDeCaja.$inferInsert {
    const { id, empresaId, ...datos } = conceptoDeCaja.instantanea();
    return { ...datos, id: id.valor, empresaId: empresaId.valor };
  },

  aDto({ empresaId, creadoEn, actualizadoEn, creadoPor, actualizadoPor, ...dto }: Fila): ConceptoDeCajaDto {
    return dto;
  },
};

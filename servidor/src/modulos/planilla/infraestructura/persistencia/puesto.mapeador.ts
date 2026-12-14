import { Identificador } from '../../../core/compartido/dominio/identificador.js';
import type { ConceptoDePuestoDto, PuestoDto } from '../../aplicacion/dto/puesto.dto.js';
import { conceptosDeSistemaDelPuesto } from '../../dominio/conceptos-de-sistema-del-puesto.js';
import type { ConceptoDePuesto } from '../../dominio/datos-de-puesto.js';
import { Puesto } from '../../dominio/puesto.js';
import type { conceptosDePuesto } from './conceptos-de-puesto.tablas.js';
import type { puestos } from './puestos.tablas.js';

type Fila = typeof puestos.$inferSelect;
type FilaDeConcepto = typeof conceptosDePuesto.$inferSelect;
type FilaConDepartamento = Fila & { departamentoNombre: string | null };

/** Lo que guarda la fila de un concepto del puesto, sin las columnas de enlace. */
export const conceptoDePuestoDe = ({ conceptoId, valor, cantidad }: FilaDeConcepto): ConceptoDePuesto => ({
  conceptoId,
  valor,
  cantidad,
});

/** Traduce entre las filas de las tablas, la entidad y lo que ve la pantalla. */
export const mapeadorDePuesto = {
  aEntidad(
    { id, empresaId, creadoEn, actualizadoEn, creadoPor, actualizadoPor, ...campos }: Fila,
    conceptos: ConceptoDePuesto[],
  ): Puesto {
    return Puesto.reconstruir({
      ...campos,
      conceptos,
      id: Identificador.desde(id),
      empresaId: Identificador.desde(empresaId),
    });
  },

  aFila(puesto: Puesto): typeof puestos.$inferInsert {
    const { id, empresaId, conceptos: _conceptos, ...datos } = puesto.instantanea();
    return { ...datos, id: id.valor, empresaId: empresaId.valor };
  },

  aFilasDeConceptos(puesto: Puesto): Array<typeof conceptosDePuesto.$inferInsert> {
    const { id, empresaId, conceptos } = puesto.instantanea();
    return conceptos.map((concepto) => ({ ...concepto, puestoId: id.valor, empresaId: empresaId.valor }));
  },

  aDto(
    { empresaId, creadoEn, actualizadoEn, creadoPor, actualizadoPor, ...dto }: FilaConDepartamento,
    conceptos: ConceptoDePuestoDto[],
  ): PuestoDto {
    return { ...dto, conceptos, conceptosDeSistema: conceptosDeSistemaDelPuesto(dto) };
  },
};

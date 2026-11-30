import { Identificador } from '../../../core/compartido/dominio/identificador.js';
import type { CajaDto } from '../../aplicacion/dto/caja.dto.js';
import { Caja } from '../../dominio/caja.js';
import type { cajas } from './cajas.tablas.js';

type Fila = typeof cajas.$inferSelect;

/** Traduce entre la fila de la tabla, la entidad y lo que ve la pantalla. */
export const mapeadorDeCaja = {
  aEntidad({ id, empresaId, creadoEn, actualizadoEn, creadoPor, actualizadoPor, ...campos }: Fila): Caja {
    return Caja.reconstruir({
      ...campos,
      id: Identificador.desde(id),
      empresaId: Identificador.desde(empresaId),
    });
  },

  /** La clase y la empresa nunca cambian (la base lo impide): al guardar solo se escriben los datos editables. */
  aFila(caja: Caja): typeof cajas.$inferInsert {
    const { id, empresaId, ...datos } = caja.instantanea();
    return { ...datos, id: id.valor, empresaId: empresaId.valor };
  },

  aDto({
    empresaId,
    creadoEn,
    actualizadoEn,
    creadoPor,
    actualizadoPor,
    ...dto
  }: Fila & Pick<CajaDto, 'localidadNombre' | 'bodegaNombre'>): CajaDto {
    return dto;
  },
};

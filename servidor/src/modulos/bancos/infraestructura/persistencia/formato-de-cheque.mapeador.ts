import { Identificador } from '../../../core/compartido/dominio/identificador.js';
import type { FormatoDeChequeGuardadoDto } from '../../aplicacion/dto/formato-de-cheque.dto.js';
import { FormatoGuardado } from '../../dominio/formato-guardado.js';
import type { formatosDeCheque } from './formatos-de-cheque.tablas.js';

type Fila = typeof formatosDeCheque.$inferSelect;

/** Traduce entre la fila de la tabla, la entidad y lo que ve la pantalla. */
export const mapeadorDeFormatoDeCheque = {
  aEntidad({ id, cuentaId, creadoEn, actualizadoEn, creadoPor, actualizadoPor, ajustes, ...campos }: Fila) {
    return FormatoGuardado.reconstruir({
      ...campos,
      id: Identificador.desde(id),
      cuentaId: Identificador.desde(cuentaId),
      ajustes: ajustes as Record<string, unknown>,
    });
  },

  aFila(formato: FormatoGuardado): typeof formatosDeCheque.$inferInsert {
    const { id, cuentaId, ...datos } = formato.instantanea();
    return { ...datos, id: id.valor, cuentaId: cuentaId.valor };
  },

  aDto(fila: Fila & { chequerasQueLoUsan: number }): FormatoDeChequeGuardadoDto {
    const { id, nombre, base, versionDeBase, ajustes, huellaProbada, probadoPor, probadoEn, activo } = fila;
    return {
      id,
      nombre,
      base,
      versionDeBase,
      ajustes: ajustes as Record<string, unknown>,
      huellaProbada,
      probadoPor,
      probadoEn: probadoEn ? probadoEn.toISOString() : null,
      activo,
      chequerasQueLoUsan: fila.chequerasQueLoUsan,
    };
  },
};

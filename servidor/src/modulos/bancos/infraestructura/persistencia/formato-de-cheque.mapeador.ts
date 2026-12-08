import { sql, type SQL } from 'drizzle-orm';
import { deLaTransaccion } from '../../../core/base-datos/columnas.js';
import { Identificador } from '../../../core/compartido/dominio/identificador.js';
import type { FormatoDeChequeDto } from '../../aplicacion/dto/formato-de-cheque.dto.js';
import { FormatoGuardado } from '../../dominio/formato-guardado.js';
import { formatosDeCheque } from './formatos-de-cheque.tablas.js';

type Fila = typeof formatosDeCheque.$inferSelect;
type FilaNueva = Omit<typeof formatosDeCheque.$inferInsert, 'probadoPor'> & { probadoPor: string | SQL | null };

/**
 * Puente hasta IC-15: el dominio aún marca «probado» con `probadoEn`, y la base ya exige huella y autor con él
 * (`formatos_de_cheque_prueba_completa`). Se guarda una huella de forma válida pero que nunca coincide con la de un
 * formato real. IC-15 la reemplaza por la huella del formato resuelto.
 */
const HUELLA_PROVISIONAL = `v1:${'0'.repeat(64)}`;

/** Traduce entre la fila de la tabla, la entidad y lo que ve la pantalla. */
export const mapeadorDeFormatoDeCheque = {
  aEntidad({
    id,
    cuentaId,
    creadoEn,
    actualizadoEn,
    creadoPor,
    actualizadoPor,
    ajustes,
    base,
    versionDeBase,
    huellaProbada,
    probadoPor,
    ...campos
  }: Fila) {
    return FormatoGuardado.reconstruir({
      ...campos,
      id: Identificador.desde(id),
      cuentaId: Identificador.desde(cuentaId),
      base: base as FormatoDeChequeDto['base'],
      ajustes: ajustes as Record<string, unknown>,
    });
  },

  aFila(formato: FormatoGuardado): FilaNueva {
    const { id, cuentaId, ...datos } = formato.instantanea();
    const probado = datos.probadoEn !== null;
    return {
      ...datos,
      id: id.valor,
      cuentaId: cuentaId.valor,
      versionDeBase: 1,
      huellaProbada: probado ? HUELLA_PROVISIONAL : null,
      probadoPor: probado ? sql`coalesce(${formatosDeCheque.probadoPor}, ${deLaTransaccion.usuario()})` : null,
    };
  },

  aDto(fila: Fila & { chequerasQueLoUsan: number }): FormatoDeChequeDto {
    const { id, nombre, base, ajustes, probadoEn, activo, chequerasQueLoUsan } = fila;
    return {
      id,
      nombre,
      base: base as FormatoDeChequeDto['base'],
      ajustes: ajustes as Record<string, unknown>,
      probadoEn: probadoEn ? probadoEn.toISOString() : null,
      activo,
      chequerasQueLoUsan,
    };
  },
};

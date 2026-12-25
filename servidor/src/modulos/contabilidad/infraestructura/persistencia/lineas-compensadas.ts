import { and, eq, isNull, sql, type SQL } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { lineasDePartida } from './lineas-de-partida.tablas.js';
import { partidas } from './partidas.tablas.js';

const otrasLineas = alias(lineasDePartida, 'lineas_del_documento');
const otrasPartidas = alias(partidas, 'partidas_del_documento');

/**
 * Deja fuera las líneas sin tercero que, sumadas en su cuenta con las demás sin tercero del mismo documento de origen y
 * hasta el corte, quedan en cero: al asignar el tercero después, la línea opuesta salda la original y ya no falta nada
 * (CT-TER-B). Montos opuestos de documentos distintos, o sin documento, no se compensan.
 *
 * La consulta que la usa une `lineasDePartida` con `partidas`.
 */
export function sinCompensarEnSuDocumento(hastaElCorte: (suPartida: typeof otrasPartidas) => SQL): SQL {
  const saldoDelDocumento = transaccionEnCurso()
    .select({ saldo: sql`sum(${otrasLineas.debe} - ${otrasLineas.haber})` })
    .from(otrasLineas)
    .innerJoin(otrasPartidas, eq(otrasPartidas.id, otrasLineas.partidaId))
    .where(
      and(
        eq(otrasPartidas.empresaId, partidas.empresaId),
        eq(otrasPartidas.origenModulo, partidas.origenModulo),
        eq(otrasPartidas.origenDocumentoId, partidas.origenDocumentoId),
        eq(otrasPartidas.estado, 'contabilizada'),
        eq(otrasLineas.cuentaId, lineasDePartida.cuentaId),
        isNull(otrasLineas.terceroId),
        hastaElCorte(otrasPartidas),
      ),
    );
  return sql`(${partidas.origenDocumentoId} is null or (${saldoDelDocumento}) <> 0)`;
}

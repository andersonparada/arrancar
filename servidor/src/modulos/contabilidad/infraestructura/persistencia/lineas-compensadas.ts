import { and, eq, isNull, sql, type SQL } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { lineasDePartida } from './lineas-de-partida.tablas.js';
import { partidas } from './partidas.tablas.js';

const otrasLineas = alias(lineasDePartida, 'lineas_del_documento');
const otrasPartidas = alias(partidas, 'partidas_del_documento');

/** Qué partidas del documento entran en la cuenta: las de hasta un corte. */
export type HastaElCorte = (suPartida: typeof otrasPartidas) => SQL;

/**
 * Las líneas sin tercero del mismo documento de origen y la misma cuenta que la línea de la consulta que la usa, hasta
 * el corte. Las consultas que usan este archivo unen `lineasDePartida` con `partidas`.
 */
const delMismoDocumento = (hastaElCorte: HastaElCorte) =>
  and(
    eq(otrasPartidas.empresaId, partidas.empresaId),
    eq(otrasPartidas.origenModulo, partidas.origenModulo),
    eq(otrasPartidas.origenDocumentoId, partidas.origenDocumentoId),
    eq(otrasPartidas.estado, 'contabilizada'),
    eq(otrasLineas.cuentaId, lineasDePartida.cuentaId),
    isNull(otrasLineas.terceroId),
    hastaElCorte(otrasPartidas),
  );

const delDocumento = (dato: SQL, condicion: SQL | undefined) =>
  transaccionEnCurso()
    .select({ dato })
    .from(otrasLineas)
    .innerJoin(otrasPartidas, eq(otrasPartidas.id, otrasLineas.partidaId))
    .where(condicion);

const saldoDelDocumento = (hastaElCorte: HastaElCorte): SQL =>
  sql`(${delDocumento(sql`coalesce(sum(${otrasLineas.debe} - ${otrasLineas.haber}), 0)`, delMismoDocumento(hastaElCorte))})`;

/**
 * La línea todavía cuenta a alguno de los cortes: sumada en su cuenta con las demás sin tercero de su documento de
 * origen no queda en cero. Al asignar el tercero después, la línea opuesta salda la original y ya no falta nada
 * (CT-TER-B). Montos opuestos de documentos distintos, o sin documento, no se compensan.
 *
 * Un reporte de un rango pasa dos cortes, el inicio y el fin: lo que venía pendiente de antes sigue a la vista junto a
 * la línea que lo salda, para que el saldo anterior y los movimientos cuadren con el reporte del rango previo.
 */
export function sinCompensarEnSuDocumento(...cortes: HastaElCorte[]): SQL {
  const conSaldo = cortes.map((corte) => sql`${saldoDelDocumento(corte)} <> 0`);
  return sql`(${partidas.origenDocumentoId} is null or ${sql.join(conSaldo, sql` or `)})`;
}

/**
 * La línea no tiene una opuesta del mismo monto en su documento hasta el corte. Se anulan de la más antigua a la más
 * nueva, así que al asignar y luego quitar un tercero queda una sola línea, la última, y no las tres.
 */
export function sinParejaEnSuDocumento(hastaElCorte: HastaElCorte): SQL {
  const { debe, haber } = lineasDePartida;
  const iguales = and(
    delMismoDocumento(hastaElCorte),
    eq(otrasLineas.debe, debe),
    eq(otrasLineas.haber, haber),
    sql`(${otrasPartidas.ejercicio}, ${otrasPartidas.mes}, ${otrasPartidas.fecha}, ${otrasPartidas.numero}, ${otrasPartidas.id}, ${otrasLineas.numero})
      <= (${partidas.ejercicio}, ${partidas.mes}, ${partidas.fecha}, ${partidas.numero}, ${partidas.id}, ${lineasDePartida.numero})`,
  );
  const opuestas = and(delMismoDocumento(hastaElCorte), eq(otrasLineas.debe, haber), eq(otrasLineas.haber, debe));
  return sql`(${partidas.origenDocumentoId} is null
    or (${delDocumento(sql`count(*)`, iguales)}) > (${delDocumento(sql`count(*)`, opuestas)}))`;
}

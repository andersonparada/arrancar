import { sql } from 'drizzle-orm';
import { check, foreignKey, index, uniqueIndex, type AnyPgColumn, type ExtraConfigColumn } from 'drizzle-orm/pg-core';
import { CAUSAS_DE_TRAMO } from '../../dominio/depreciacion/tramo.js';
import { activos } from './activos.tablas.js';
import { divisiones } from './divisiones.tablas.js';
import { mejoras } from './mejoras.tablas.js';

type Columnas = Record<
  | 'empresaId'
  | 'activoId'
  | 'libro'
  | 'causa'
  | 'mejoraId'
  | 'divisionId'
  | 'porDepreciar'
  | 'valorResidual'
  | 'meses'
  | 'porcentaje'
  | 'baseDelPorcentaje'
  | 'cuotaMensual'
  | 'excesoDeNotaDeCredito'
  | 'vigente',
  AnyPgColumn
> &
  Record<'desdePeriodo', ExtraConfigColumn>;

const enSql = (valores: readonly string[]) => sql.raw(valores.map((valor) => `'${valor}'`).join(', '));

/** El activo es de la misma empresa que el tramo. */
export function llavesDeTramo(t: Columnas) {
  return [
    foreignKey({
      name: 'tramos_activo_fk',
      columns: [t.activoId, t.empresaId],
      foreignColumns: [activos.id, activos.empresaId],
    }),
    foreignKey({
      name: 'tramos_mejora_fk',
      columns: [t.mejoraId, t.empresaId],
      foreignColumns: [mejoras.id, mejoras.empresaId],
    }),
    foreignKey({
      name: 'tramos_division_fk',
      columns: [t.divisionId, t.empresaId],
      foreignColumns: [divisiones.id, divisiones.empresaId],
    }),
  ];
}

/** Un solo tramo vigente por activo, libro y mes; y el índice que busca el que rige un mes. */
export function indicesDeTramo(t: Columnas) {
  return [
    uniqueIndex('tramos_vigente_unico')
      .on(t.activoId, t.libro, t.desdePeriodo)
      .where(sql`${t.vigente}`),
    index('tramos_activo_libro_idx')
      .on(t.activoId, t.libro, t.desdePeriodo.desc())
      .where(sql`${t.vigente}`),
    uniqueIndex('tramos_mejora_libro_unico')
      .on(t.mejoraId, t.libro)
      .where(sql`${t.mejoraId} is not null`),
    index('tramos_exceso_contable_idx')
      .on(t.empresaId, t.activoId)
      .where(sql`${t.libro} = 'contable' and ${t.excesoDeNotaDeCredito} > 0`),
    index('tramos_division_idx')
      .on(t.divisionId)
      .where(sql`${t.divisionId} is not null`),
  ];
}

/** Los checks de §5.8 que la base garantiza aunque se escriba sin pasar por el dominio. */
export function reglasDeTramo(t: Columnas) {
  return [
    check('tramos_libro', sql`${t.libro} in ('contable', 'fiscal')`),
    check('tramos_causa', sql`${t.causa} in (${enSql(CAUSAS_DE_TRAMO)})`),
    check('tramos_causa_de_matricula_fiscal', sql`${t.causa} <> 'cambio_de_matricula' or ${t.libro} = 'fiscal'`),
    check('tramos_de_mejora', sql`(${t.causa} in ('mejora', 'costo_posterior')) = (${t.mejoraId} is not null)`),
    check('tramos_de_division', sql`(${t.causa} = 'division') = (${t.divisionId} is not null)`),
    check('tramos_primer_dia', sql`extract(day from ${t.desdePeriodo}) = 1`),
    check(
      'tramos_montos',
      sql`${t.porDepreciar} >= 0 and ${t.valorResidual} >= 0 and ${t.cuotaMensual} >= 0 and ${t.excesoDeNotaDeCredito} >= 0`,
    ),
    check(
      'tramos_exceso_contable',
      sql`${t.libro} <> 'contable' or ${t.excesoDeNotaDeCredito} = 0
        or (${t.causa} = 'costo_posterior' and ${t.porDepreciar} = 0)`,
    ),
    check('tramos_residual_fiscal', sql`${t.libro} <> 'fiscal' or ${t.valorResidual} = 0`),
    check('tramos_meses_contables', sql`(${t.libro} = 'contable') = (${t.meses} is not null)`),
    check(
      'tramos_porcentaje_fiscal',
      sql`(${t.libro} = 'fiscal') = (${t.porcentaje} is not null and ${t.baseDelPorcentaje} is not null)`,
    ),
  ];
}

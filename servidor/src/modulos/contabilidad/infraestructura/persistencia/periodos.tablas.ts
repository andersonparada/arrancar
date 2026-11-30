import { sql } from 'drizzle-orm';
import {
  check,
  date,
  foreignKey,
  jsonb,
  primaryKey,
  smallint,
  text,
  timestamp,
  uuid,
  type PgColumn,
} from 'drizzle-orm/pg-core';
import { autoria, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import {
  ESTADOS_DE_PERIODO,
  MOTIVOS_DE_PERIODO_DEFINITIVO,
  type EstadoDePeriodo,
  type MotivoDePeriodoDefinitivo,
} from '../../dominio/periodo.js';
import { esquemaContabilidad } from './esquema.tablas.js';
import { impresiones } from './impresiones.tablas.js';

const enSql = (valores: readonly string[]) => sql.raw(valores.map((valor) => `'${valor}'`).join(', '));

const columnasDePeriodos = {
  empresaId: uuid()
    .notNull()
    .references(() => empresas.id, { onDelete: 'cascade' }),
  ejercicio: smallint().notNull(),
  mes: smallint().notNull(),
  desde: date({ mode: 'string' }).notNull(),
  hasta: date({ mode: 'string' }).notNull(),
  estado: text().$type<EstadoDePeriodo>().notNull().default('abierto'),
  cerradoEn: timestamp({ withTimezone: true }),
  cerradoPor: uuid(),
  revision: jsonb(),
  motivoDeCierre: text(),
  vecesReabierto: smallint().notNull().default(0),
  definitivoPor: text().$type<MotivoDePeriodoDefinitivo>(),
  impresionId: uuid(),
  ...marcasDeTiempo,
  ...autoria,
};

type Columnas = Record<keyof typeof columnasDePeriodos, PgColumn>;

/** Las fechas del mes: el 13 es el 31 de diciembre. */
const fechas = (t: Columnas) => [
  check('periodos_mes_valido', sql`${t.mes} between 1 and 13`),
  check('periodos_ejercicio_del_mes', sql`extract(year from ${t.desde}) = ${t.ejercicio}`),
  check('periodos_rango_valido', sql`${t.desde} <= ${t.hasta}`),
  check(
    'periodos_el_13_es_un_dia',
    sql`${t.mes} <> 13 or (${t.desde} = ${t.hasta} and extract(month from ${t.desde}) = 12 and extract(day from ${t.desde}) = 31)`,
  ),
];

/** El estado, su cierre y lo que lo hizo definitivo (E-1: el 13 no es definitivo por ser el 13). */
const estados = (t: Columnas) => [
  check('periodos_estado_valido', sql`${t.estado} in (${enSql(ESTADOS_DE_PERIODO)})`),
  check('periodos_cierre_con_fecha', sql`(${t.estado} <> 'abierto') = (${t.cerradoEn} is not null)`),
  check(
    'periodos_motivo_de_cierre_largo',
    sql`${t.motivoDeCierre} is null or char_length(btrim(${t.motivoDeCierre})) between 1 and 500`,
  ),
  check(
    'periodos_definitivo_por_valido',
    sql`${t.definitivoPor} is null or ${t.definitivoPor} in (${enSql(MOTIVOS_DE_PERIODO_DEFINITIVO)})`,
  ),
  check('periodos_definitivo_con_motivo', sql`(${t.estado} = 'definitivo') = (${t.definitivoPor} is not null)`),
  check(
    'periodos_impresion_si_definitivo_por_impresion',
    sql`${t.definitivoPor} is distinct from 'impresion' or ${t.impresionId} is not null`,
  ),
  check('periodos_impresion_solo_si_definitivo', sql`${t.impresionId} is null or ${t.estado} = 'definitivo'`),
];

/**
 * Los meses de la contabilidad de cada empresa: del 1 al 12 y el 13 de cierre (`docs/modulos/diseno-contabilidad.md`
 * §5.4). Nacen abiertos al necesitarlos y nunca se borran. `impresion_id` es la impresión que lo hizo definitivo.
 */
export const periodos = esquemaContabilidad.table('periodos', columnasDePeriodos, (t) => [
  primaryKey({ name: 'periodos_pkey', columns: [t.empresaId, t.ejercicio, t.mes] }),
  ...fechas(t),
  ...estados(t),
  foreignKey({
    name: 'periodos_impresion_fk',
    columns: [t.impresionId, t.empresaId],
    foreignColumns: [impresiones.id, impresiones.empresaId],
  }),
  politicaPorEmpresa(),
]);

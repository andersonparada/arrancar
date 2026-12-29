import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  date,
  index,
  smallint,
  text,
  timestamp,
  unique,
  uuid,
  type AnyPgColumn,
} from 'drizzle-orm/pg-core';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import {
  ESTADOS_DE_PRESUPUESTO,
  FUENTES_DEL_REAL,
  LARGO_DEL_NOMBRE_DE_PRESUPUESTO,
  MAXIMO_DE_MESES,
  type EstadoDePresupuesto,
  type FuenteDelReal,
} from '../../dominio/presupuesto.js';
import { esquemaPresupuestos } from './esquema.tablas.js';

const enSql = (valores: readonly string[]) => sql.raw(valores.map((valor) => `'${valor}'`).join(', '));
const hasta = (numero: number) => sql.raw(String(numero));

const columnas = {
  id: idPrimario(),
  empresaId: uuid()
    .notNull()
    .references(() => empresas.id, { onDelete: 'cascade' }),
  nombre: text().notNull(),
  mesInicial: date().notNull(),
  meses: smallint().notNull(),
  fuenteDelReal: text().$type<FuenteDelReal>(),
  estado: text().$type<EstadoDePresupuesto>().default('borrador').notNull(),
  aprobadoPor: uuid(),
  aprobadoEn: timestamp({ withTimezone: true }),
  esPrincipal: boolean().default(false).notNull(),
  ...marcasDeTiempo,
  ...autoria,
};

type Columnas = Record<keyof typeof columnas, AnyPgColumn>;

const reglas = (t: Columnas) => [
  check(
    'presupuestos_nombre_largo',
    sql`char_length(btrim(${t.nombre})) between 1 and ${hasta(LARGO_DEL_NOMBRE_DE_PRESUPUESTO)}`,
  ),
  check('presupuestos_mes_inicial_valido', sql`extract(day from ${t.mesInicial}) = 1`),
  check('presupuestos_meses_validos', sql`${t.meses} between 1 and ${hasta(MAXIMO_DE_MESES)}`),
  check('presupuestos_estado_valido', sql`${t.estado} in (${enSql(ESTADOS_DE_PRESUPUESTO)})`),
  check('presupuestos_fuente_valida', sql`${t.fuenteDelReal} in (${enSql(FUENTES_DEL_REAL)})`),
  check(
    'presupuestos_aprobacion_completa',
    sql`num_nonnulls(${t.aprobadoPor}, ${t.aprobadoEn}, ${t.fuenteDelReal}) = case when ${t.estado} = 'borrador' then 0 else 3 end`,
  ),
  check('presupuestos_principal_aprobado', sql`not ${t.esPrincipal} or ${t.estado} <> 'borrador'`),
];

/**
 * Los presupuestos de cada empresa. Uno solo es el principal en cada mes (restricción de exclusión) y lo aprobado no se
 * reescribe (disparadores): las dos cosas van en la migración escrita a mano.
 */
export const presupuestos = esquemaPresupuestos.table('presupuestos', columnas, (t) => [
  unique('presupuestos_id_empresa_unico').on(t.id, t.empresaId),
  index('presupuestos_empresa_idx').on(t.empresaId),
  ...reglas(t),
  politicaPorEmpresa(),
]);

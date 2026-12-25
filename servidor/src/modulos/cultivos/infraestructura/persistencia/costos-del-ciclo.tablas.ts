import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  date,
  foreignKey,
  index,
  numeric,
  text,
  unique,
  uuid,
  type AnyPgColumn,
} from 'drizzle-orm/pg-core';
import { politicaPorAlcance } from '../../../core/base-datos/alcance.js';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { ALCANCE_DE_LOCALIDADES } from '../../../empresas/infraestructura/persistencia/accesos-a-localidades.tablas.js';
import { ciclos } from './ciclos.tablas.js';
import { esquemaCultivos } from './esquema.tablas.js';
import { rubros } from './rubros.tablas.js';

/** Los orígenes de una fila del auxiliar (`diseno-cultivos.md` §3.5); cada paso suma el suyo. */
export const ORIGENES_DE_COSTO = [
  'saldo_inicial',
  'jornales',
  'planilla',
  'insumos',
  'asignacion',
  'reparto',
  'depreciacion',
  'renta_en_especie',
  'recalculo_de_insumos',
  'cosecha',
  'perdida',
  'liquidacion',
  'traslado_a_activo',
  'traslado_entre_ciclos',
  'deterioro_del_ciclo',
  'ajuste_de_renta',
] as const;

export type OrigenDeCosto = (typeof ORIGENES_DE_COSTO)[number];

/**
 * Los orígenes que forman el costo real del ciclo (§3.5, corrección 14): los cargos, con sus reversas. Ni la cosecha, ni
 * la pérdida, ni el traslado a Activos fijos lo restan: la pérdida se resta una sola vez, en la liquidación.
 */
export const ORIGENES_DE_CARGO: readonly OrigenDeCosto[] = [
  'saldo_inicial',
  'jornales',
  'planilla',
  'insumos',
  'asignacion',
  'reparto',
  'depreciacion',
  'renta_en_especie',
  'recalculo_de_insumos',
  'traslado_entre_ciclos',
  'ajuste_de_renta',
];

const columnas = {
  id: idPrimario(),
  empresaId: uuid()
    .notNull()
    .references(() => empresas.id, { onDelete: 'cascade' }),
  cicloId: uuid().notNull(),
  localidadId: uuid().notNull(),
  fecha: date().notNull(),
  /** La fecha del hecho que causa la fila (la de la labor, aplicación…); en una reversa, la de su original (CU-6e). */
  fechaDelHecho: date().notNull(),
  rubroId: uuid(),
  origen: text().$type<OrigenDeCosto>().notNull(),
  origenId: uuid().notNull(),
  monto: numeric({ precision: 14, scale: 2 }).notNull(),
  esReversa: boolean().notNull().default(false),
  parcelaId: uuid(),
  ...marcasDeTiempo,
  ...autoria,
};

type Columnas = Record<keyof typeof columnas, AnyPgColumn>;

const lista = sql.raw(ORIGENES_DE_COSTO.map((origen) => `'${origen}'`).join(', '));

const reglas = (t: Columnas) => [
  check('costos_del_ciclo_hecho_no_posterior', sql`${t.fechaDelHecho} <= ${t.fecha}`),
  check('costos_del_ciclo_origen_valido', sql`${t.origen} in (${lista})`),
  check('costos_del_ciclo_monto_valido', sql`${t.monto} <> 0`),
  // Solo la cosecha, la pérdida, la liquidación y el traslado a Activos fijos no llevan rubro.
  check(
    'costos_del_ciclo_rubro_de_su_origen',
    sql`(${t.origen} in ('cosecha', 'perdida', 'liquidacion', 'traslado_a_activo', 'deterioro_del_ciclo')) = (${t.rubroId} is null)`,
  ),
  // Los cargos suman; la fila contraria de una anulación resta. Lo de la planilla va con su signo (las liberaciones restan). Cosecha, pérdida y traslado a activo restan; la liquidación, el deterioro, el ajuste de la renta y el traslado entre ciclos (sale de uno y entra al otro) van con su signo.
  check(
    'costos_del_ciclo_signo_de_su_origen',
    sql`${t.origen} in ('planilla', 'recalculo_de_insumos', 'liquidacion', 'traslado_entre_ciclos', 'deterioro_del_ciclo', 'ajuste_de_renta') or (${t.monto} > 0) = (${t.esReversa} = (${t.origen} in ('cosecha', 'perdida', 'traslado_a_activo')))`,
  ),
];

/**
 * El auxiliar de costos: una fila por cada efecto, con signo, que nunca se borra ni se cambia (`diseno-cultivos.md`
 * §3.5 y §5.16). Anular un origen agrega la fila contraria. Toda pantalla y reporte de costos lee de aquí.
 */
export const costosDelCiclo = esquemaCultivos.table('costos_del_ciclo', columnas, (t) => [
  foreignKey({
    name: 'costos_del_ciclo_ciclo_fk',
    columns: [t.cicloId, t.empresaId, t.localidadId],
    foreignColumns: [ciclos.id, ciclos.empresaId, ciclos.localidadId],
  }),
  foreignKey({
    name: 'costos_del_ciclo_rubro_fk',
    columns: [t.rubroId, t.empresaId],
    foreignColumns: [rubros.id, rubros.empresaId],
  }),
  ...reglas(t),
  // Los dos lados de un traslado entre ciclos comparten el renglón de origen: el ciclo los distingue.
  unique('costos_del_ciclo_origen_unico').on(t.origen, t.origenId, t.cicloId, t.esReversa),
  // Destino de la llave de los ajustes de una división.
  unique('costos_del_ciclo_id_empresa_localidad_unico').on(t.id, t.empresaId, t.localidadId),
  index('costos_del_ciclo_ciclo_fecha_idx').on(t.cicloId, t.fecha),
  index('costos_del_ciclo_ciclo_rubro_hecho_idx').on(t.cicloId, t.rubroId, t.fechaDelHecho),
  index('costos_del_ciclo_empresa_fecha_idx').on(t.empresaId, t.localidadId, t.fecha),
  index('costos_del_ciclo_parcela_idx')
    .on(t.parcelaId)
    .where(sql`${t.parcelaId} is not null`),
  politicaPorEmpresa(),
  politicaPorAlcance(ALCANCE_DE_LOCALIDADES, 'localidad_id'),
]);

import { sql } from 'drizzle-orm';
import {
  check,
  date,
  foreignKey,
  index,
  numeric,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  type AnyPgColumn,
} from 'drizzle-orm/pg-core';
import { politicaPorAlcance } from '../../../core/base-datos/alcance.js';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { fechaDeAnulacionPosterior, restriccionesDeAnulacion } from '../../../core/base-datos/restricciones.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { activos } from '../../../activos-fijos/infraestructura/persistencia/activos.tablas.js';
import { ALCANCE_DE_LOCALIDADES } from '../../../empresas/infraestructura/persistencia/accesos-a-localidades.tablas.js';
import { localidades } from '../../../empresas/infraestructura/persistencia/localidades.tablas.js';
import { ciclos } from './ciclos.tablas.js';
import { esquemaCultivos } from './esquema.tablas.js';
import { rubros } from './rubros.tablas.js';

const columnas = {
  id: idPrimario(),
  empresaId: uuid()
    .notNull()
    .references(() => empresas.id, { onDelete: 'cascade' }),
  activoFijoId: uuid().notNull(),
  /** El primer día del mes cuya depreciación se carga. */
  mes: date().notNull(),
  /** La fecha contable de la fila del auxiliar. */
  fecha: date().notNull(),
  localidadId: uuid().notNull(),
  /** La campaña de la plantación o el ciclo del activo dedicado; nulo = bolsa común de la localidad. */
  cicloId: uuid(),
  rubroId: uuid().notNull(),
  monto: numeric({ precision: 14, scale: 2 }).notNull(),
  forma: text().$type<'automatica' | 'manual'>().notNull(),
  estado: text().$type<'vigente' | 'anulado'>().notNull().default('vigente'),
  fechaDeAnulacion: date(),
  anuladoEn: timestamp({ withTimezone: true }),
  anuladoPor: uuid(),
  motivoDeAnulacion: text(),
  ...marcasDeTiempo,
  ...autoria,
};

type Columnas = Record<keyof typeof columnas, AnyPgColumn>;

const llaves = (t: Columnas) => [
  foreignKey({
    name: 'cargos_por_depreciacion_activo_fk',
    columns: [t.activoFijoId, t.empresaId],
    foreignColumns: [activos.id, activos.empresaId],
  }),
  foreignKey({
    name: 'cargos_por_depreciacion_localidad_fk',
    columns: [t.localidadId, t.empresaId],
    foreignColumns: [localidades.id, localidades.empresaId],
  }),
  foreignKey({
    name: 'cargos_por_depreciacion_ciclo_fk',
    columns: [t.cicloId, t.empresaId, t.localidadId],
    foreignColumns: [ciclos.id, ciclos.empresaId, ciclos.localidadId],
  }),
  foreignKey({
    name: 'cargos_por_depreciacion_rubro_fk',
    columns: [t.rubroId, t.empresaId],
    foreignColumns: [rubros.id, rubros.empresaId],
  }),
];

const reglas = (t: Columnas) => [
  check('cargos_por_depreciacion_estado_valido', sql`${t.estado} in ('vigente', 'anulado')`),
  check('cargos_por_depreciacion_forma_valida', sql`${t.forma} in ('automatica', 'manual')`),
  check('cargos_por_depreciacion_mes_valido', sql`extract(day from ${t.mes}) = 1`),
  check('cargos_por_depreciacion_fecha_del_mes', sql`${t.fecha} >= ${t.mes}`),
  check('cargos_por_depreciacion_monto_positivo', sql`${t.monto} > 0`),
  ...restriccionesDeAnulacion('cargos_por_depreciacion', t),
  fechaDeAnulacionPosterior('cargos_por_depreciacion', t),
];

const SIN_CICLO = sql`'00000000-0000-0000-0000-000000000000'::uuid`;

const indices = (t: Columnas) => [
  // Un cargo vigente por activo, mes y destino (la bolsa cuenta como un destino).
  uniqueIndex('cargos_por_depreciacion_uno_por_destino')
    .on(t.empresaId, t.activoFijoId, t.mes, sql`coalesce(${t.cicloId}, ${SIN_CICLO})`)
    .where(sql`${t.estado} = 'vigente'`),
  index('cargos_por_depreciacion_activo_idx').on(t.activoFijoId, t.mes),
  index('cargos_por_depreciacion_ciclo_idx')
    .on(t.cicloId)
    .where(sql`${t.cicloId} is not null`),
  index('cargos_por_depreciacion_bolsa_idx')
    .on(t.localidadId, t.fecha)
    .where(sql`${t.cicloId} is null`),
  index('cargos_por_depreciacion_rubro_idx').on(t.rubroId),
  // Para saber si un mes de Activos fijos tiene cargos vigentes antes de reabrirlo.
  index('cargos_por_depreciacion_mes_idx')
    .on(t.empresaId, t.mes)
    .where(sql`${t.estado} = 'vigente'`),
];

/**
 * La depreciación del mes de un activo cargada a un ciclo o a la bolsa común (`diseno-cultivos.md` §5.11 b). Con la
 * seguridad por empresa y por localidad (RLS). Sin `delete`: se anula. Que lo vigente de un activo en un mes no pase de
 * su depreciación lo controla el caso de uso con un candado por activo.
 */
export const cargosPorDepreciacion = esquemaCultivos.table('cargos_por_depreciacion', columnas, (t) => [
  ...llaves(t),
  ...reglas(t),
  ...indices(t),
  politicaPorEmpresa(),
  politicaPorAlcance(ALCANCE_DE_LOCALIDADES, 'localidad_id'),
]);

import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  date,
  foreignKey,
  index,
  numeric,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
  type AnyPgColumn,
} from 'drizzle-orm/pg-core';
import { politicaPorAlcance } from '../../../core/base-datos/alcance.js';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { fechaDeAnulacionPosterior, restriccionesDeAnulacion } from '../../../core/base-datos/restricciones.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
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
  localidadId: uuid().notNull(),
  /** El primer día del mes que se reparte. */
  mes: date().notNull(),
  /** La fecha contable de las filas del auxiliar. */
  fecha: date().notNull(),
  base: text().$type<'superficie_util_por_dias' | 'solo_sembrado' | 'manual'>().notNull(),
  /** El reparto de diciembre que vacía la bolsa: todo va a gasto. */
  deCierre: boolean().notNull().default(false),
  rubroId: uuid().notNull(),
  monto: numeric({ precision: 14, scale: 2 }).notNull(),
  superficieUtilM2: numeric({ precision: 14, scale: 2 }),
  montoNoAbsorbido: numeric({ precision: 14, scale: 2 }).notNull().default('0'),
  estado: text().$type<'vigente' | 'anulado'>().notNull().default('vigente'),
  fechaDeAnulacion: date(),
  anuladoEn: timestamp({ withTimezone: true }),
  anuladoPor: uuid(),
  motivoDeAnulacion: text(),
  ...marcasDeTiempo,
  ...autoria,
};

type Columnas = Record<keyof typeof columnas, AnyPgColumn>;

const reglas = (t: Columnas) => [
  check('repartos_estado_valido', sql`${t.estado} in ('vigente', 'anulado')`),
  check('repartos_base_valida', sql`${t.base} in ('superficie_util_por_dias', 'solo_sembrado', 'manual')`),
  check('repartos_mes_valido', sql`extract(day from ${t.mes}) = 1`),
  check('repartos_fecha_del_mes', sql`${t.fecha} >= ${t.mes}`),
  check('repartos_monto_positivo', sql`${t.monto} > 0`),
  check('repartos_no_absorbido_valido', sql`${t.montoNoAbsorbido} >= 0 and ${t.montoNoAbsorbido} <= ${t.monto}`),
  check('repartos_superficie_valida', sql`${t.superficieUtilM2} is null or ${t.superficieUtilM2} > 0`),
  check('repartos_cierre_en_diciembre', sql`not ${t.deCierre} or extract(month from ${t.mes}) = 12`),
  ...restriccionesDeAnulacion('repartos', t),
  fechaDeAnulacionPosterior('repartos', t),
];

const unicosEIndices = (t: Columnas) => [
  // Destino de las llaves de las líneas.
  unique('repartos_id_empresa_localidad_unico').on(t.id, t.empresaId, t.localidadId),
  // Un reparto vigente por localidad y mes, y uno solo de cierre.
  uniqueIndex('repartos_uno_por_mes')
    .on(t.empresaId, t.localidadId, t.mes)
    .where(sql`${t.estado} = 'vigente' and not ${t.deCierre}`),
  uniqueIndex('repartos_uno_de_cierre_por_mes')
    .on(t.empresaId, t.localidadId, t.mes)
    .where(sql`${t.estado} = 'vigente' and ${t.deCierre}`),
  index('repartos_localidad_mes_idx').on(t.localidadId, t.mes),
  index('repartos_rubro_idx').on(t.rubroId),
];

/**
 * Lo que se repartió de la bolsa común de una localidad en un mes (`diseno-cultivos.md` §5.12). Con la seguridad por
 * empresa y por localidad (RLS). Sin `delete`: se anula. `monto` = Σ de sus líneas + `monto_no_absorbido` (dominio).
 */
export const repartos = esquemaCultivos.table('repartos', columnas, (t) => [
  foreignKey({
    name: 'repartos_localidad_fk',
    columns: [t.localidadId, t.empresaId],
    foreignColumns: [localidades.id, localidades.empresaId],
  }),
  foreignKey({
    name: 'repartos_rubro_fk',
    columns: [t.rubroId, t.empresaId],
    foreignColumns: [rubros.id, rubros.empresaId],
  }),
  ...reglas(t),
  ...unicosEIndices(t),
  politicaPorEmpresa(),
  politicaPorAlcance(ALCANCE_DE_LOCALIDADES, 'localidad_id'),
]);

const columnasDeLineas = {
  id: idPrimario(),
  empresaId: uuid()
    .notNull()
    .references(() => empresas.id, { onDelete: 'cascade' }),
  repartoId: uuid().notNull(),
  localidadId: uuid().notNull(),
  cicloId: uuid().notNull(),
  /** m² × factor × días, con cuatro decimales. */
  baseCalculada: numeric({ precision: 18, scale: 4 }).notNull(),
  monto: numeric({ precision: 14, scale: 2 }).notNull(),
  ...marcasDeTiempo,
  ...autoria,
};

/**
 * Lo que recibió cada ciclo de un reparto. Solo se agregan (la aplicación no tiene `update` ni `delete`); la llave al
 * reparto es `cascade` para que el esquema no deje líneas huérfanas.
 */
export const lineasDeReparto = esquemaCultivos.table('lineas_de_reparto', columnasDeLineas, (t) => [
  foreignKey({
    name: 'lineas_de_reparto_reparto_fk',
    columns: [t.repartoId, t.empresaId, t.localidadId],
    foreignColumns: [repartos.id, repartos.empresaId, repartos.localidadId],
  }).onDelete('cascade'),
  foreignKey({
    name: 'lineas_de_reparto_ciclo_fk',
    columns: [t.cicloId, t.empresaId, t.localidadId],
    foreignColumns: [ciclos.id, ciclos.empresaId, ciclos.localidadId],
  }),
  check('lineas_de_reparto_monto_positivo', sql`${t.monto} > 0`),
  check('lineas_de_reparto_base_valida', sql`${t.baseCalculada} >= 0`),
  unique('lineas_de_reparto_ciclo_unico').on(t.repartoId, t.cicloId),
  index('lineas_de_reparto_ciclo_idx').on(t.cicloId),
  politicaPorEmpresa(),
  politicaPorAlcance(ALCANCE_DE_LOCALIDADES, 'localidad_id'),
]);

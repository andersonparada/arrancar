import { sql } from 'drizzle-orm';
import {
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
import { ciclos } from './ciclos.tablas.js';
import { esquemaCultivos } from './esquema.tablas.js';
import { rubros } from './rubros.tablas.js';

const columnas = {
  id: idPrimario(),
  empresaId: uuid()
    .notNull()
    .references(() => empresas.id, { onDelete: 'cascade' }),
  localidadId: uuid().notNull(),
  cicloDeOrigenId: uuid().notNull(),
  cicloNuevoId: uuid().notNull(),
  fecha: date().notNull(),
  areaTrasladadaM2: numeric({ precision: 14, scale: 2 }).notNull(),
  areaDelOrigenM2: numeric({ precision: 14, scale: 2 }).notNull(),
  monto: numeric({ precision: 14, scale: 2 }).notNull(),
  /** Cómo se trata un costo que llega tarde: se fija al dividir y no cambia (CU-6e). */
  politicaDeCostoTardio: text().$type<'repartir' | 'al_origen'>().notNull().default('repartir'),
  estado: text().$type<'vigente' | 'anulada'>().notNull().default('vigente'),
  fechaDeAnulacion: date(),
  anuladoEn: timestamp({ withTimezone: true }),
  anuladoPor: uuid(),
  motivoDeAnulacion: text(),
  ...marcasDeTiempo,
  ...autoria,
};

type Columnas = Record<keyof typeof columnas, AnyPgColumn>;

const reglas = (t: Columnas) => [
  check('divisiones_de_ciclo_estado_valido', sql`${t.estado} in ('vigente', 'anulada')`),
  check('divisiones_de_ciclo_ciclos_distintos', sql`${t.cicloDeOrigenId} <> ${t.cicloNuevoId}`),
  check(
    'divisiones_de_ciclo_area_valida',
    sql`${t.areaTrasladadaM2} > 0 and ${t.areaTrasladadaM2} < ${t.areaDelOrigenM2}`,
  ),
  check('divisiones_de_ciclo_monto_valido', sql`${t.monto} >= 0`),
  check('divisiones_de_ciclo_politica_valida', sql`${t.politicaDeCostoTardio} in ('repartir', 'al_origen')`),
  ...restriccionesDeAnulacion('divisiones_de_ciclo', t, 'anulada'),
  fechaDeAnulacionPosterior('divisiones_de_ciclo', t),
];

/**
 * La división de un ciclo anual en dos (`diseno-cultivos.md` §22.3). Con la seguridad por empresa y por localidad (RLS).
 * Sin `delete`: se anula. `monto` = Σ de sus renglones (dominio).
 */
export const divisionesDeCiclo = esquemaCultivos.table('divisiones_de_ciclo', columnas, (t) => [
  foreignKey({
    name: 'divisiones_de_ciclo_origen_fk',
    columns: [t.cicloDeOrigenId, t.empresaId, t.localidadId],
    foreignColumns: [ciclos.id, ciclos.empresaId, ciclos.localidadId],
  }),
  foreignKey({
    name: 'divisiones_de_ciclo_nuevo_fk',
    columns: [t.cicloNuevoId, t.empresaId, t.localidadId],
    foreignColumns: [ciclos.id, ciclos.empresaId, ciclos.localidadId],
  }),
  ...reglas(t),
  // Destino de las llaves de los renglones.
  unique('divisiones_de_ciclo_id_empresa_localidad_unico').on(t.id, t.empresaId, t.localidadId),
  uniqueIndex('divisiones_de_ciclo_una_vigente_por_nuevo')
    .on(t.cicloNuevoId)
    .where(sql`${t.estado} = 'vigente'`),
  index('divisiones_de_ciclo_origen_idx').on(t.cicloDeOrigenId),
  politicaPorEmpresa(),
  politicaPorAlcance(ALCANCE_DE_LOCALIDADES, 'localidad_id'),
]);

const columnasDeRenglones = {
  id: idPrimario(),
  empresaId: uuid()
    .notNull()
    .references(() => empresas.id, { onDelete: 'cascade' }),
  divisionId: uuid().notNull(),
  localidadId: uuid().notNull(),
  rubroId: uuid().notNull(),
  monto: numeric({ precision: 14, scale: 2 }).notNull(),
  ...marcasDeTiempo,
  ...autoria,
};

/**
 * Lo que pasó al ciclo nuevo de cada rubro. Solo se agregan (la aplicación no tiene `update` ni `delete`); la llave a la
 * división es `cascade` para que el esquema no deje renglones huérfanos.
 */
export const renglonesDeDivision = esquemaCultivos.table('renglones_de_division', columnasDeRenglones, (t) => [
  foreignKey({
    name: 'renglones_de_division_division_fk',
    columns: [t.divisionId, t.empresaId, t.localidadId],
    foreignColumns: [divisionesDeCiclo.id, divisionesDeCiclo.empresaId, divisionesDeCiclo.localidadId],
  }).onDelete('cascade'),
  foreignKey({
    name: 'renglones_de_division_rubro_fk',
    columns: [t.rubroId, t.empresaId],
    foreignColumns: [rubros.id, rubros.empresaId],
  }),
  check('renglones_de_division_monto_positivo', sql`${t.monto} > 0`),
  unique('renglones_de_division_rubro_unico').on(t.divisionId, t.rubroId),
  index('renglones_de_division_rubro_idx').on(t.rubroId),
  politicaPorEmpresa(),
  politicaPorAlcance(ALCANCE_DE_LOCALIDADES, 'localidad_id'),
]);

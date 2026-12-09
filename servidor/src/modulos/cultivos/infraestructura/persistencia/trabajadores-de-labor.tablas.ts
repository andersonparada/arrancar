import { sql } from 'drizzle-orm';
import { boolean, check, foreignKey, index, numeric, text, uuid, type AnyPgColumn } from 'drizzle-orm/pg-core';
import { politicaPorAlcance } from '../../../core/base-datos/alcance.js';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { ALCANCE_DE_LOCALIDADES } from '../../../empresas/infraestructura/persistencia/accesos-a-localidades.tablas.js';
import { esquemaCultivos } from './esquema.tablas.js';
import { jornaleros } from './jornaleros.tablas.js';
import { labores } from './labores.tablas.js';

const columnas = {
  id: idPrimario(),
  empresaId: uuid()
    .notNull()
    .references(() => empresas.id, { onDelete: 'cascade' }),
  laborId: uuid().notNull(),
  localidadId: uuid().notNull(),
  jornaleroId: uuid(),
  nombre: text().notNull(),
  dpi: text(),
  jornales: numeric({ precision: 8, scale: 2 }).notNull(),
  afiliadoIgss: boolean().notNull().default(false),
  factorAplicado: numeric({ precision: 5, scale: 2 }).notNull().default('0'),
  monto: numeric({ precision: 14, scale: 2 }).notNull(),
  prestaciones: numeric({ precision: 14, scale: 2 }).notNull().default('0'),
  cuotasPatronales: numeric({ precision: 14, scale: 2 }).notNull().default('0'),
  ...marcasDeTiempo,
  ...autoria,
};

type Columnas = Record<keyof typeof columnas, AnyPgColumn>;

const llaves = (t: Columnas) => [
  foreignKey({
    name: 'trabajadores_de_labor_labor_fk',
    columns: [t.laborId, t.empresaId, t.localidadId],
    foreignColumns: [labores.id, labores.empresaId, labores.localidadId],
  }),
  foreignKey({
    name: 'trabajadores_de_labor_jornalero_fk',
    columns: [t.jornaleroId, t.empresaId],
    foreignColumns: [jornaleros.id, jornaleros.empresaId],
  }),
];

const reglas = (t: Columnas) => [
  check(
    'trabajadores_de_labor_jornales_validos',
    sql`${t.jornales} > 0 and ${t.jornales} * 2 = trunc(${t.jornales} * 2)`,
  ),
  check(
    'trabajadores_de_labor_nombre_valido',
    sql`char_length(${t.nombre}) between 1 and 120 and ${t.nombre} = btrim(${t.nombre})`,
  ),
  check('trabajadores_de_labor_dpi_valido', sql`${t.dpi} is null or ${t.dpi} ~ '^[0-9]{13}$'`),
  check(
    'trabajadores_de_labor_importes_validos',
    sql`${t.monto} >= 0 and ${t.prestaciones} >= 0 and ${t.cuotasPatronales} >= 0`,
  ),
  check('trabajadores_de_labor_factor_valido', sql`${t.factorAplicado} between 0 and 200`),
];

/**
 * El detalle por trabajador de una labor, para el reporte de pago de la cuadrilla (`diseno-cultivos.md` §5.9 y §22.1).
 * Copia el nombre, el DPI y la afiliación del jornalero al registrar: cambiar el catálogo no cambia lo ya registrado.
 * Lleva su propia localidad con la llave compuesta al padre, para que el alcance no dependa de unir la labor.
 */
export const trabajadoresDeLabor = esquemaCultivos.table('trabajadores_de_labor', columnas, (t) => [
  ...llaves(t),
  ...reglas(t),
  index('trabajadores_de_labor_labor_idx').on(t.laborId),
  index('trabajadores_de_labor_jornalero_idx')
    .on(t.jornaleroId)
    .where(sql`${t.jornaleroId} is not null`),
  politicaPorEmpresa(),
  politicaPorAlcance(ALCANCE_DE_LOCALIDADES, 'localidad_id'),
]);

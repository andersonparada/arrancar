import { sql } from 'drizzle-orm';
import {
  check,
  date,
  foreignKey,
  index,
  integer,
  numeric,
  smallint,
  text,
  unique,
  uniqueIndex,
  uuid,
  type AnyPgColumn,
} from 'drizzle-orm/pg-core';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { unidades } from '../../../inventarios/infraestructura/persistencia/unidades.tablas.js';
import type { EstadoDeVersion } from '../../dominio/receta.js';
import { esquemaProduccion } from './esquema.tablas.js';
import { recetas } from './recetas.tablas.js';

const columnas = {
  id: idPrimario(),
  // Sin cascada: se borran con su receta; así el disparador de lo publicado no estorba al borrar.
  empresaId: uuid()
    .notNull()
    .references(() => empresas.id),
  recetaId: uuid().notNull(),
  numero: integer().notNull(),
  estado: text().$type<EstadoDeVersion>().notNull().default('borrador'),
  vigenteDesde: date({ mode: 'string' }),
  rendimiento: numeric({ precision: 14, scale: 4 }).notNull(),
  unidadId: uuid().notNull(),
  /** Sueldos y gas por tanda, a producción normal. */
  manoDeObra: numeric({ precision: 14, scale: 2 }).notNull().default('0'),
  gastosIndirectos: numeric({ precision: 14, scale: 2 }).notNull().default('0'),
  diasDeVida: smallint(),
  /** Solo con varios productos: % aprovechado, o cuánta materia prima lleva una unidad del primer principal. */
  rendimientoNormal: numeric({ precision: 14, scale: 4 }),
  preparacion: text(),
  ...marcasDeTiempo,
  ...autoria,
};

type Columnas = Record<keyof typeof columnas, AnyPgColumn>;

const llaves = (t: Columnas) => [
  foreignKey({
    name: 'versiones_receta_fk',
    columns: [t.recetaId, t.empresaId],
    foreignColumns: [recetas.id, recetas.empresaId],
  }).onDelete('cascade'),
  foreignKey({
    name: 'versiones_unidad_fk',
    columns: [t.unidadId, t.empresaId],
    foreignColumns: [unidades.id, unidades.empresaId],
  }),
];

const indices = (t: Columnas) => [
  unique('versiones_id_empresa_unico').on(t.id, t.empresaId),
  unique('versiones_numero_unico').on(t.recetaId, t.numero),
  unique('versiones_vigencia_unica').on(t.recetaId, t.vigenteDesde),
  uniqueIndex('versiones_un_borrador')
    .on(t.recetaId)
    .where(sql`${t.estado} = 'borrador'`),
  index('versiones_unidad_idx').on(t.unidadId),
];

const reglas = (t: Columnas) => [
  check('versiones_estado', sql`${t.estado} in ('borrador', 'publicada')`),
  check('versiones_publicada_con_vigencia', sql`${t.estado} = 'borrador' or ${t.vigenteDesde} is not null`),
  check('versiones_rendimiento', sql`${t.rendimiento} > 0`),
  check('versiones_montos', sql`${t.manoDeObra} >= 0 and ${t.gastosIndirectos} >= 0`),
  check('versiones_rendimiento_normal', sql`${t.rendimientoNormal} > 0`),
  check('versiones_dias_de_vida', sql`${t.diasDeVida} > 0`),
  check('versiones_preparacion_largo', sql`char_length(${t.preparacion}) between 1 and 4000`),
];

/** Cómo se hace una receta desde una fecha; la publicada no se cambia (disparador). */
export const versiones = esquemaProduccion.table('versiones', columnas, (t) => [
  ...llaves(t),
  ...indices(t),
  ...reglas(t),
  politicaPorEmpresa(),
]);

import { sql } from 'drizzle-orm';
import { check, foreignKey, index, uniqueIndex, type AnyPgColumn } from 'drizzle-orm/pg-core';
import { localidades } from '../../../empresas/infraestructura/persistencia/localidades.tablas.js';

type Columnas = Record<
  | 'empresaId'
  | 'numero'
  | 'localidadId'
  | 'estado'
  | 'cerradoEn'
  | 'cerradoPor'
  | 'participantes'
  | 'observaciones'
  | 'anuladoEn'
  | 'anuladoPor'
  | 'motivoDeAnulacion',
  AnyPgColumn
>;

/** La localidad es de la misma empresa que el inventario. */
export function llavesDeInventario(t: Columnas) {
  return [
    foreignKey({
      name: 'inventarios_localidad_fk',
      columns: [t.localidadId, t.empresaId],
      foreignColumns: [localidades.id, localidades.empresaId],
    }),
  ];
}

const SIN_LOCALIDAD = '00000000-0000-0000-0000-000000000000';

/** Uno en curso por localidad (o uno para toda la empresa), y búsqueda por estado. */
export function indicesDeInventario(t: Columnas) {
  return [
    uniqueIndex('inventarios_en_curso_unico')
      .on(t.empresaId, sql`coalesce(${t.localidadId}, ${sql.raw(`'${SIN_LOCALIDAD}'::uuid`)})`)
      .where(sql`${t.estado} = 'en_curso'`),
    index('inventarios_estado_idx').on(t.empresaId, t.estado),
  ];
}

/** Los checks de §5.13 que la base garantiza aunque se escriba sin pasar por el dominio. */
export function reglasDeInventario(t: Columnas) {
  return [
    check('inventarios_estado', sql`${t.estado} in ('en_curso', 'cerrado', 'anulado')`),
    check('inventarios_numero_positivo', sql`${t.numero} >= 1`),
    check(
      'inventarios_cierre_completo',
      sql`(${t.estado} = 'cerrado') = (${t.cerradoEn} is not null and ${t.cerradoPor} is not null)`,
    ),
    check(
      'inventarios_anulacion_completa',
      sql`(${t.estado} = 'anulado') = (${t.anuladoEn} is not null and ${t.anuladoPor} is not null and ${t.motivoDeAnulacion} is not null)`,
    ),
    check('inventarios_participantes', sql`char_length(btrim(${t.participantes})) between 1 and 500`),
    check(
      'inventarios_observaciones',
      sql`${t.observaciones} is null or char_length(btrim(${t.observaciones})) between 1 and 500`,
    ),
  ];
}

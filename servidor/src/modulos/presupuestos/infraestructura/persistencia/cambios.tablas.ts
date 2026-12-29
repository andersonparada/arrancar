import { sql } from 'drizzle-orm';
import { check, foreignKey, index, numeric, text, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { CLASES_DE_CAMBIO, LARGO_DEL_MOTIVO, type ClaseDeCambio } from '../../dominio/cambios.js';
import { esquemaPresupuestos } from './esquema.tablas.js';
import { renglones } from './renglones.tablas.js';

const enSql = (valores: readonly string[]) => sql.raw(valores.map((valor) => `'${valor}'`).join(', '));

/** Ampliaciones, reducciones y traslados de lo aprobado. Solo se agrega: vigente = original + la suma de sus cambios. */
export const cambios = esquemaPresupuestos.table(
  'cambios',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    renglonId: uuid().notNull(),
    monto: numeric({ precision: 14, scale: 2 }).notNull(),
    clase: text().$type<ClaseDeCambio>().notNull(),
    trasladoId: uuid(),
    motivo: text(),
    /** Van en la primera línea de cada cambio: un reintento con la misma clave no lo repite. */
    claveDeIdempotencia: uuid(),
    hashDelContenido: text(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    foreignKey({
      name: 'cambios_renglon_fk',
      columns: [t.renglonId, t.empresaId],
      foreignColumns: [renglones.id, renglones.empresaId],
    }).onDelete('cascade'),
    index('cambios_empresa_idx').on(t.empresaId),
    index('cambios_renglon_idx').on(t.renglonId),
    uniqueIndex('cambios_idempotencia_unica')
      .on(t.empresaId, t.claveDeIdempotencia)
      .where(sql`${t.claveDeIdempotencia} is not null`),
    check('cambios_idempotencia_completa', sql`(${t.claveDeIdempotencia} is null) = (${t.hashDelContenido} is null)`),
    check('cambios_clase_valida', sql`${t.clase} in (${enSql(CLASES_DE_CAMBIO)})`),
    check(
      'cambios_signo',
      sql`${t.monto} <> 0 and (${t.clase} <> 'ampliacion' or ${t.monto} > 0) and (${t.clase} <> 'reduccion' or ${t.monto} < 0)`,
    ),
    check('cambios_traslado_con_id', sql`(${t.clase} = 'traslado') = (${t.trasladoId} is not null)`),
    check(
      'cambios_motivo_largo',
      sql`${t.motivo} is null or char_length(${t.motivo}) between 1 and ${sql.raw(String(LARGO_DEL_MOTIVO))}`,
    ),
    politicaPorEmpresa(),
  ],
);

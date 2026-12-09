import { sql } from 'drizzle-orm';
import { check, foreignKey, index, primaryKey, uuid } from 'drizzle-orm/pg-core';
import { politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { conceptos } from './conceptos.tablas.js';
import { esquemaPlanilla } from './esquema-planilla.tablas.js';

/**
 * Los conceptos que suma la base de un concepto de porcentaje (`docs/modulos/diseno-planilla.md` §5.7). Se borran con
 * su concepto; un concepto que sirve de base a otro no se elimina. El dominio revisa los ciclos con todo el grafo.
 */
export const conceptosBase = esquemaPlanilla.table(
  'conceptos_base',
  {
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    conceptoId: uuid().notNull(),
    conceptoBaseId: uuid().notNull(),
  },
  (t) => [
    primaryKey({ name: 'conceptos_base_pk', columns: [t.conceptoId, t.conceptoBaseId] }),
    foreignKey({
      name: 'conceptos_base_concepto_fk',
      columns: [t.conceptoId, t.empresaId],
      foreignColumns: [conceptos.id, conceptos.empresaId],
    }).onDelete('cascade'),
    foreignKey({
      name: 'conceptos_base_base_fk',
      columns: [t.conceptoBaseId, t.empresaId],
      foreignColumns: [conceptos.id, conceptos.empresaId],
    }),
    index('conceptos_base_base_idx').on(t.conceptoBaseId),
    check('conceptos_base_distintos', sql`${t.conceptoId} <> ${t.conceptoBaseId}`),
    politicaPorEmpresa(),
  ],
);

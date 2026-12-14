import { sql } from 'drizzle-orm';
import { check, foreignKey, index, numeric, primaryKey, uuid } from 'drizzle-orm/pg-core';
import { politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { conceptos } from './conceptos.tablas.js';
import { esquemaPlanilla } from './esquema-planilla.tablas.js';
import { puestos } from './puestos.tablas.js';

/**
 * Los conceptos que un puesto propone con su valor (`docs/modulos/diseno-planilla.md` §21.3). Se borran con su puesto;
 * un concepto que algún puesto usa no se elimina. Solo ingresos admitidos: lo revisa el dominio, porque un check no
 * ve la naturaleza del concepto.
 */
export const conceptosDePuesto = esquemaPlanilla.table(
  'conceptos_de_puesto',
  {
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    puestoId: uuid().notNull(),
    conceptoId: uuid().notNull(),
    valor: numeric({ precision: 14, scale: 4 }),
    cantidad: numeric({ precision: 10, scale: 2 }),
  },
  (t) => [
    primaryKey({ name: 'conceptos_de_puesto_pk', columns: [t.puestoId, t.conceptoId] }),
    foreignKey({
      name: 'conceptos_de_puesto_puesto_fk',
      columns: [t.puestoId, t.empresaId],
      foreignColumns: [puestos.id, puestos.empresaId],
    }).onDelete('cascade'),
    foreignKey({
      name: 'conceptos_de_puesto_concepto_fk',
      columns: [t.conceptoId, t.empresaId],
      foreignColumns: [conceptos.id, conceptos.empresaId],
    }),
    index('conceptos_de_puesto_concepto_idx').on(t.conceptoId),
    check('conceptos_de_puesto_valor_valido', sql`${t.valor} is null or ${t.valor} >= 0`),
    check('conceptos_de_puesto_cantidad_valida', sql`${t.cantidad} is null or ${t.cantidad} > 0`),
    politicaPorEmpresa(),
  ],
);

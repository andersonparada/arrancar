import { sql } from 'drizzle-orm';
import { check, foreignKey, index, numeric, primaryKey, smallint, uuid } from 'drizzle-orm/pg-core';
import { autoria, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { cuentas } from './cuentas.tablas.js';
import { esquemaContabilidad } from './esquema.tablas.js';
import { periodos } from './periodos.tablas.js';

/**
 * Lo que movió cada cuenta de detalle en un mes al cerrarlo (`docs/modulos/diseno-contabilidad.md` §5.8): Debe y Haber
 * del período, sin arrastrar el saldo anterior. Se escribe al cerrar y se borra al reabrir (la auditoría de la
 * reapertura guarda lo que había). Sirve de constancia de lo que se cerró y para los reportes de meses cerrados.
 */
export const saldosDePeriodo = esquemaContabilidad.table(
  'saldos_de_periodo',
  {
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    ejercicio: smallint().notNull(),
    mes: smallint().notNull(),
    cuentaId: uuid().notNull(),
    debe: numeric({ precision: 14, scale: 2 }).notNull(),
    haber: numeric({ precision: 14, scale: 2 }).notNull(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    primaryKey({ name: 'saldos_de_periodo_pkey', columns: [t.empresaId, t.ejercicio, t.mes, t.cuentaId] }),
    foreignKey({
      name: 'saldos_de_periodo_periodo_fk',
      columns: [t.empresaId, t.ejercicio, t.mes],
      foreignColumns: [periodos.empresaId, periodos.ejercicio, periodos.mes],
    }),
    foreignKey({
      name: 'saldos_de_periodo_cuenta_fk',
      columns: [t.cuentaId, t.empresaId],
      foreignColumns: [cuentas.id, cuentas.empresaId],
    }),
    index('saldos_de_periodo_cuenta_idx').on(t.cuentaId),
    check('saldos_de_periodo_montos_validos', sql`${t.debe} >= 0 and ${t.haber} >= 0`),
    politicaPorEmpresa(),
  ],
);

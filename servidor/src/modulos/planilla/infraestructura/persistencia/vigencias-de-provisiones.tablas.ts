import { boolean, date, index, uuid } from 'drizzle-orm/pg-core';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { esquemaPlanilla } from './esquema-planilla.tablas.js';

/**
 * Los cambios de `planilla.contabilidad.registrar_provisiones` y desde cuándo rige cada uno: el día 1 del mes siguiente
 * al cambio (`docs/modulos/diseno-planilla.md` §34, decisión del 2026-12-15, punto 7). Cada planilla aplica el valor
 * vigente en su fecha de devengo, así un mismo mes nunca queda mezclado. Solo se agrega.
 */
export const vigenciasDeProvisiones = esquemaPlanilla.table(
  'vigencias_de_provisiones',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    rigeDesde: date({ mode: 'string' }).notNull(),
    /** El valor desde esa fecha. */
    registrar: boolean().notNull(),
    /** El valor que regía antes del cambio. */
    anterior: boolean().notNull(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [index('vigencias_de_provisiones_empresa_idx').on(t.empresaId, t.rigeDesde), politicaPorEmpresa()],
);

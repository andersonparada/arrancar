import { boolean, date, index, text, uuid } from 'drizzle-orm/pg-core';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { esquemaPlanilla } from './esquema-planilla.tablas.js';

/**
 * Los cambios de las políticas contables que se avisan en la cuadratura y desde cuándo rige cada uno
 * (`docs/modulos/diseno-planilla.md` §34). `registrar_provisiones` rige desde el día 1 del mes siguiente al cambio
 * (decisión del 2026-12-15, punto 7): cada planilla aplica el valor vigente en su fecha de devengo, así un mismo mes nunca
 * queda mezclado. `separar_no_deducibles` rige desde el día del cambio y solo deja la fecha para el aviso (2026-12-16,
 * punto 8). Los dos guardan el valor efectivo de antes y de después. Solo se agrega.
 */
export const vigenciasDeProvisiones = esquemaPlanilla.table(
  'vigencias_de_provisiones',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    /** La variable de `planilla.contabilidad.*` que cambió. */
    variable: text().notNull().default('registrar_provisiones'),
    rigeDesde: date({ mode: 'string' }).notNull(),
    /** El valor efectivo desde esa fecha. */
    registrar: boolean().notNull(),
    /** El valor efectivo que regía antes del cambio. */
    anterior: boolean().notNull(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [index('vigencias_de_provisiones_empresa_idx').on(t.empresaId, t.rigeDesde), politicaPorEmpresa()],
);

import { sql } from 'drizzle-orm';
import { check, date, index, text, uuid } from 'drizzle-orm/pg-core';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { enSql } from '../../../core/base-datos/restricciones.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { esquemaGanaderia } from './esquema.tablas.js';

/**
 * El historial de cierres de Ganadería (§3.11, §5.21): cada vez que se cierra o se reabre queda una fila con la fecha
 * que quedó vigente. La aplicación solo agrega (privilegios restringidos); la vigente es la última fila de la empresa.
 * El cierre es de la empresa entera, no por finca.
 */
export const cierres = esquemaGanaderia.table(
  'cierres',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    accion: text().$type<'cerrar' | 'reabrir'>().notNull(),
    cerradoHasta: date().notNull(),
    motivo: text(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    index('cierres_vigente_idx').on(t.empresaId, t.creadoEn.desc()),
    check('cierres_accion_valida', sql`${t.accion} in (${enSql(['cerrar', 'reabrir'])})`),
    check('cierres_motivo_rango', sql`${t.motivo} is null or char_length(btrim(${t.motivo})) between 10 and 300`),
    check('cierres_motivo_al_reabrir', sql`(${t.accion} = 'reabrir') = (${t.motivo} is not null)`),
    politicaPorEmpresa(),
  ],
);

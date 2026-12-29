import { sql } from 'drizzle-orm';
import { check, date, numeric, text, unique, uuid } from 'drizzle-orm/pg-core';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { CLASES_DE_IMPUESTO, type ClaseDeImpuesto } from '../../dominio/dinero/impuestos.js';
import { LARGO_DEL_MOTIVO } from '../../dominio/cambios.js';
import { esquemaPresupuestos } from './esquema.tablas.js';

const enSql = (valores: readonly string[]) => sql.raw(valores.map((valor) => `'${valor}'`).join(', '));

/** El impuesto que la persona puso en lugar del calculado, por el mes en que se paga. */
export const ajustesDeImpuestos = esquemaPresupuestos.table(
  'ajustes_de_impuestos',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    mes: date().notNull(),
    clase: text().$type<ClaseDeImpuesto>().notNull(),
    monto: numeric({ precision: 14, scale: 2 }).notNull(),
    motivo: text(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    unique('ajustes_de_impuestos_mes_clase_unico').on(t.empresaId, t.mes, t.clase),
    check('ajustes_de_impuestos_mes_valido', sql`extract(day from ${t.mes}) = 1`),
    check('ajustes_de_impuestos_clase_valida', sql`${t.clase} in (${enSql(CLASES_DE_IMPUESTO)})`),
    check('ajustes_de_impuestos_monto_valido', sql`${t.monto} >= 0`),
    check(
      'ajustes_de_impuestos_motivo_largo',
      sql`${t.motivo} is null or char_length(${t.motivo}) between 1 and ${sql.raw(String(LARGO_DEL_MOTIVO))}`,
    ),
    politicaPorEmpresa(),
  ],
);

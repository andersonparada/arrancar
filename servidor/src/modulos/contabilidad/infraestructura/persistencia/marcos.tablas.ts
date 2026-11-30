import { sql } from 'drizzle-orm';
import { check, primaryKey, smallint, text, uuid } from 'drizzle-orm/pg-core';
import { autoria, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { EDICIONES_NIIF, MARCOS, type EdicionNiif, type Marco } from '../../dominio/marcos/marco.js';
import { esquemaContabilidad } from './esquema.tablas.js';

const enSql = (valores: readonly string[]) => sql.raw(valores.map((valor) => `'${valor}'`).join(', '));

/**
 * El marco contable de la empresa con su vigencia por ejercicio (`docs/modulos/diseno-contabilidad.md` §5.11b): cada fila
 * rige desde su ejercicio hasta la fila siguiente. No se borra.
 */
export const marcos = esquemaContabilidad.table(
  'marcos',
  {
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    desdeEjercicio: smallint().notNull(),
    marco: text().$type<Marco>().notNull(),
    edicion: text().$type<EdicionNiif>(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    primaryKey({ name: 'marcos_pkey', columns: [t.empresaId, t.desdeEjercicio] }),
    check('marcos_marco_valido', sql`${t.marco} in (${enSql(MARCOS)})`),
    check('marcos_edicion_valida', sql`${t.edicion} is null or ${t.edicion} in (${enSql(EDICIONES_NIIF)})`),
    check('marcos_edicion_segun_marco', sql`(${t.marco} = 'niif_pymes') = (${t.edicion} is not null)`),
    check('marcos_ejercicio_valido', sql`${t.desdeEjercicio} between 2000 and 2200`),
    politicaPorEmpresa(),
  ],
);

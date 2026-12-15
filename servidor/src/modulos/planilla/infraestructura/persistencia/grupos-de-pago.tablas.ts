import { sql } from 'drizzle-orm';
import { boolean, check, date, foreignKey, index, text, unique, uuid } from 'drizzle-orm/pg-core';
import { politicaPorAlcanceOpcional, politicasDelRegistroConAlcance } from '../../../core/base-datos/alcance.js';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import {
  ALCANCE_DE_LOCALIDADES,
  localidades,
} from '../../../empresas/infraestructura/persistencia/localidades.tablas.js';
import type { Periodicidad } from '../../dominio/datos-de-puesto.js';
import { ALCANCE_DE_GRUPOS } from './alcance-de-grupos.js';
import { esquemaPlanilla } from './esquema-planilla.tablas.js';

/**
 * Los grupos de pago de cada empresa: los trabajadores que se pagan juntos con la misma periodicidad
 * (`docs/modulos/diseno-planilla.md` §5.12). Cada usuario solo ve los que tiene asignados (o todos con alcance total);
 * la localidad es opcional y, si la tiene, también limita. Lo que apunta a un grupo usa `grupos_de_pago_id_empresa_unico`.
 */
export const gruposDePago = esquemaPlanilla.table(
  'grupos_de_pago',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    codigo: text().notNull(),
    nombre: text().notNull(),
    periodicidad: text().$type<Periodicidad>().notNull(),
    /** Su día de la semana es el inicio de la semana del séptimo (D22-5). */
    fechaAncla: date({ mode: 'string' }).notNull(),
    localidadId: uuid(),
    activo: boolean().default(true).notNull(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    unique('grupos_de_pago_codigo_unico').on(t.empresaId, t.codigo),
    unique('grupos_de_pago_nombre_unico').on(t.empresaId, t.nombre),
    unique('grupos_de_pago_id_empresa_unico').on(t.id, t.empresaId),
    foreignKey({
      name: 'grupos_de_pago_localidad_fk',
      columns: [t.localidadId, t.empresaId],
      foreignColumns: [localidades.id, localidades.empresaId],
    }),
    index('grupos_de_pago_localidad_idx')
      .on(t.localidadId)
      .where(sql`${t.localidadId} is not null`),
    check('grupos_de_pago_codigo_valido', sql`${t.codigo} ~ '^[A-Z0-9-]{1,12}$'`),
    check('grupos_de_pago_nombre_valido', sql`char_length(trim(${t.nombre})) between 1 and 80`),
    check(
      'grupos_de_pago_periodicidad_valida',
      sql`${t.periodicidad} in ('mensual', 'quincenal', 'catorcenal', 'semanal')`,
    ),
    politicaPorEmpresa(),
    ...politicasDelRegistroConAlcance(ALCANCE_DE_GRUPOS),
    politicaPorAlcanceOpcional(ALCANCE_DE_LOCALIDADES, 'localidad_id'),
  ],
);

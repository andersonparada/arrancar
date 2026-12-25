import { sql } from 'drizzle-orm';
import { boolean, check, foreignKey, index, integer, jsonb, numeric, smallint, text, uuid } from 'drizzle-orm/pg-core';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import type { MotivoDeRevision } from '../../dominio/declaraciones/datos-de-la-cuota-minima.js';
import type { DestinoDelCosto } from '../../dominio/datos-de-puesto.js';
import type { ActividadDeSalarioMinimo } from '../../dominio/salario-minimo.js';
import { declaracionesDeIgss } from './declaraciones-de-igss.tablas.js';
import { esquemaPlanilla } from './esquema-planilla.tablas.js';

const dinero = () => numeric({ precision: 14, scale: 2 }).notNull().default('0');

/**
 * El estimado de la cuota mínima del IGSS de cada persona en una declaración (PL-IGSS-MIN), congelado al prepararla: no
 * se corrige ni se borra (privilegios); si cambian las cifras, se anula y se prepara otra. Solo lo lee quien ve las
 * cifras de la declaración.
 */
export const ajustesMinimos = esquemaPlanilla.table(
  'ajustes_minimos',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    declaracionId: uuid().notNull(),
    trabajadorId: uuid().notNull(),
    /** El nombre como estaba al preparar. */
    nombre: text().notNull(),
    destino: text().$type<DestinoDelCosto>().notNull(),
    localidadId: uuid(),
    actividad: text().$type<ActividadDeSalarioMinimo>().notNull(),
    circunscripcion: smallint(),
    salario: dinero(),
    cuotas: dinero(),
    base: dinero(),
    baseMesCompleto: dinero(),
    diasDeRelacion: integer().notNull(),
    diasDelPeriodo: integer().notNull(),
    calculado: boolean().notNull(),
    ajuste: dinero(),
    ajusteMaximo: dinero(),
    revisar: jsonb().$type<MotivoDeRevision[]>().notNull().default([]),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    foreignKey({
      name: 'ajustes_minimos_declaracion_fk',
      columns: [t.declaracionId, t.empresaId],
      foreignColumns: [declaracionesDeIgss.id, declaracionesDeIgss.empresaId],
    }).onDelete('cascade'),
    index('ajustes_minimos_declaracion_idx').on(t.declaracionId),
    index('ajustes_minimos_empresa_idx').on(t.empresaId),
    check('ajustes_minimos_montos_validos', sql`${t.ajuste} >= 0 and ${t.ajusteMaximo} >= ${t.ajuste}`),
    politicaPorEmpresa(),
  ],
);

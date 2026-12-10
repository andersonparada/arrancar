import { sql } from 'drizzle-orm';
import { boolean, check, date, foreignKey, index, numeric, primaryKey, uuid } from 'drizzle-orm/pg-core';
import { politicaPorAlcance } from '../../../core/base-datos/alcance.js';
import { politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { ALCANCE_DE_GRUPOS } from './alcance-de-grupos.js';
import { condiciones } from './condiciones.tablas.js';
import { conceptos } from './conceptos.tablas.js';
import { ALCANCE_DE_LOCALIDADES } from '../../../empresas/infraestructura/persistencia/localidades.tablas.js';
import { esquemaPlanilla } from './esquema-planilla.tablas.js';

/**
 * Los conceptos que se pagan o descuentan en cada período con una condición y su valor (`docs/modulos/diseno-planilla.md`
 * §5.11). Se borran con su condición; un concepto que alguna condición usa no se elimina. La localidad y el grupo son
 * copia de los de la condición, garantizada por la llave compuesta (y con `on update cascade` si la condición sin recibos
 * se corrige), para que el alcance no necesite una subconsulta por fila. Qué conceptos se admiten lo revisa el dominio.
 */
export const conceptosDeCondicion = esquemaPlanilla.table(
  'conceptos_de_condicion',
  {
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    condicionId: uuid().notNull(),
    conceptoId: uuid().notNull(),
    localidadId: uuid().notNull(),
    grupoDePagoId: uuid().notNull(),
    valor: numeric({ precision: 14, scale: 4 }),
    cantidad: numeric({ precision: 10, scale: 2 }),
    consentimientoEn: date({ mode: 'string' }),
    delPuesto: boolean().notNull().default(false),
  },
  (t) => [
    primaryKey({ name: 'conceptos_de_condicion_pk', columns: [t.condicionId, t.conceptoId] }),
    foreignKey({
      name: 'conceptos_de_condicion_condicion_fk',
      columns: [t.condicionId, t.localidadId, t.grupoDePagoId, t.empresaId],
      foreignColumns: [condiciones.id, condiciones.localidadId, condiciones.grupoDePagoId, condiciones.empresaId],
    })
      .onDelete('cascade')
      .onUpdate('cascade'),
    foreignKey({
      name: 'conceptos_de_condicion_concepto_fk',
      columns: [t.conceptoId, t.empresaId],
      foreignColumns: [conceptos.id, conceptos.empresaId],
    }),
    index('conceptos_de_condicion_concepto_idx').on(t.conceptoId),
    check('conceptos_de_condicion_valor_valido', sql`${t.valor} is null or ${t.valor} >= 0`),
    check('conceptos_de_condicion_cantidad_valida', sql`${t.cantidad} is null or ${t.cantidad} > 0`),
    politicaPorEmpresa(),
    politicaPorAlcance(ALCANCE_DE_LOCALIDADES, 'localidad_id'),
    politicaPorAlcance(ALCANCE_DE_GRUPOS, 'grupo_de_pago_id'),
  ],
);

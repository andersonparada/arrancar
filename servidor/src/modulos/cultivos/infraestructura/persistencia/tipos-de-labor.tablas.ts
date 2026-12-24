import { sql } from 'drizzle-orm';
import { boolean, check, foreignKey, index, text, unique, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { nombreNormalizado } from '../../../core/base-datos/nombre-normalizado.js';
import { labores as laboresDePlanilla } from '../../../planilla/infraestructura/persistencia/labores.tablas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { esquemaCultivos } from './esquema.tablas.js';
import { rubros } from './rubros.tablas.js';

/** Los tipos de labor de cada empresa; la seguridad por empresa (RLS) oculta las de otras. */
export const tiposDeLabor = esquemaCultivos.table(
  'tipos_de_labor',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    nombre: text().notNull(),
    rubroId: uuid().notNull(),
    aplicaInsumos: boolean().default(false).notNull(),
    esCosecha: boolean().default(false).notNull(),
    esTransformacion: boolean().default(false).notNull(),
    activo: boolean().default(true).notNull(),
    // Solo una propuesta para pagar a destajo; Cultivos no paga con ella.
    unidadSugerida: text(),
    // La labor de Planilla con la que se anota en «El día de la cuadrilla» (§10.2); una a una.
    laborDePlanillaId: uuid(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    uniqueIndex('tipos_de_labor_nombre_unico').on(t.empresaId, nombreNormalizado(t.nombre)),
    // Destino de la llave compuesta de las labores.
    unique('tipos_de_labor_id_empresa_unico').on(t.id, t.empresaId),
    foreignKey({
      name: 'tipos_de_labor_rubro_fk',
      columns: [t.rubroId, t.empresaId],
      foreignColumns: [rubros.id, rubros.empresaId],
    }),
    index('tipos_de_labor_rubro_idx').on(t.rubroId),
    check('tipos_de_labor_unidad_sugerida_valida', sql`char_length(btrim(${t.unidadSugerida})) between 1 and 30`),
    uniqueIndex('tipos_de_labor_labor_de_planilla_unica')
      .on(t.laborDePlanillaId)
      .where(sql`${t.laborDePlanillaId} is not null`),
    // En la base, borrar la labor de Planilla solo deja este campo vacío (`on delete set null (labor_de_planilla_id)`).
    foreignKey({
      name: 'tipos_de_labor_labor_de_planilla_fk',
      columns: [t.laborDePlanillaId, t.empresaId],
      foreignColumns: [laboresDePlanilla.id, laboresDePlanilla.empresaId],
    }),
    politicaPorEmpresa(),
  ],
);

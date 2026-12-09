import { boolean, foreignKey, index, text, unique, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { nombreNormalizado } from '../../../core/base-datos/nombre-normalizado.js';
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
    politicaPorEmpresa(),
  ],
);

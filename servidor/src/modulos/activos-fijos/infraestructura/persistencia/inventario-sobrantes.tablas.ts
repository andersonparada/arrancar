import { sql } from 'drizzle-orm';
import { check, foreignKey, index, text, uuid } from 'drizzle-orm/pg-core';
import { archivos } from '../../../core/archivos/infraestructura/persistencia/archivos.tablas.js';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { activos } from './activos.tablas.js';
import { esquemaActivosFijos } from './esquema.tablas.js';
import { inventarios } from './inventarios.tablas.js';

/**
 * Lo que apareció en un inventario sin estar en su lista (diseño §5.13): se regulariza después con un alta manual o de
 * saldo inicial. Solo `politicaPorEmpresa()`.
 */
export const inventarioSobrantes = esquemaActivosFijos.table(
  'inventario_sobrantes',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    inventarioId: uuid().notNull(),
    descripcion: text().notNull(),
    codigoLeido: text(),
    fotoArchivoId: uuid().references(() => archivos.id),
    regularizadoConActivoId: uuid(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    foreignKey({
      name: 'inventario_sobrantes_inventario_fk',
      columns: [t.inventarioId, t.empresaId],
      foreignColumns: [inventarios.id, inventarios.empresaId],
    }),
    foreignKey({
      name: 'inventario_sobrantes_activo_fk',
      columns: [t.regularizadoConActivoId, t.empresaId],
      foreignColumns: [activos.id, activos.empresaId],
    }),
    index('inventario_sobrantes_inventario_idx').on(t.inventarioId),
    check('inventario_sobrantes_descripcion', sql`char_length(btrim(${t.descripcion})) between 1 and 300`),
    check(
      'inventario_sobrantes_codigo',
      sql`${t.codigoLeido} is null or char_length(btrim(${t.codigoLeido})) between 1 and 60`,
    ),
    politicaPorEmpresa(),
  ],
);

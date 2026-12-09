import { sql } from 'drizzle-orm';
import { boolean, check, integer, text, unique, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { nombreNormalizado } from '../../../core/base-datos/nombre-normalizado.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { esquemaCultivos } from './esquema.tablas.js';

/** Los rubros de cada empresa; la seguridad por empresa (RLS) oculta las de otras. */
export const rubros = esquemaCultivos.table(
  'rubros',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    nombre: text().notNull(),
    orden: integer().notNull(),
    activo: boolean().default(true).notNull(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    uniqueIndex('rubros_nombre_unico').on(t.empresaId, nombreNormalizado(t.nombre)),
    // Destino de la llave compuesta de los tipos de labor.
    unique('rubros_id_empresa_unico').on(t.id, t.empresaId),
    check('rubros_orden_valido', sql`${t.orden} between 0 and 999`),
    politicaPorEmpresa(),
  ],
);

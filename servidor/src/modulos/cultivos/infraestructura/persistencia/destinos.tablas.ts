import { boolean, text, unique, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { nombreNormalizado } from '../../../core/base-datos/nombre-normalizado.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { esquemaCultivos } from './esquema.tablas.js';

/** Los destinos de cada empresa; la seguridad por empresa (RLS) oculta las de otras. */
export const destinos = esquemaCultivos.table(
  'destinos',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    nombre: text().notNull(),
    activo: boolean().default(true).notNull(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    uniqueIndex('destinos_nombre_unico').on(t.empresaId, nombreNormalizado(t.nombre)),
    // Destino de la llave compuesta de los productos y los ciclos.
    unique('destinos_id_empresa_unico').on(t.id, t.empresaId),
    politicaPorEmpresa(),
  ],
);

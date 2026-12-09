import { primaryKey, text, uuid } from 'drizzle-orm/pg-core';
import { autoria, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { esquemaCultivos } from './esquema.tablas.js';

/**
 * Marca de «ya sembrado» por empresa y catálogo sugerido (`rubros`, `destinos`, `cultivos`): así, aunque la empresa
 * elimine todo un catálogo, no se vuelve a copiar (`diseno-cultivos.md` §22.11).
 */
export const siembrasDeCatalogos = esquemaCultivos.table(
  'siembras_de_catalogos',
  {
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    catalogo: text().notNull(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [primaryKey({ name: 'siembras_de_catalogos_pk', columns: [t.empresaId, t.catalogo] }), politicaPorEmpresa()],
);

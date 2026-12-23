import { foreignKey, index, primaryKey, uuid } from 'drizzle-orm/pg-core';
import { autoria, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { archivos } from '../../../core/archivos/infraestructura/persistencia/archivos.tablas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { esquemaInventarios } from './esquema.tablas.js';
import { lineasDeAjuste } from './lineas-de-ajuste.tablas.js';

/**
 * Los archivos que respaldaron una línea **aprobada** y se le quitaron o reemplazaron. Solo se agrega: mientras un
 * archivo esté aquí no se borra (su llave lo impide) ni se vuelve a ligar.
 */
export const archivosDesligados = esquemaInventarios.table(
  'archivos_desligados',
  {
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    archivoId: uuid().notNull(),
    lineaDeAjusteId: uuid().notNull(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    primaryKey({ name: 'archivos_desligados_pk', columns: [t.archivoId, t.lineaDeAjusteId] }),
    foreignKey({
      name: 'archivos_desligados_archivo_fk',
      columns: [t.archivoId, t.empresaId],
      foreignColumns: [archivos.id, archivos.empresaId],
    }),
    foreignKey({
      name: 'archivos_desligados_linea_fk',
      columns: [t.lineaDeAjusteId, t.empresaId],
      foreignColumns: [lineasDeAjuste.id, lineasDeAjuste.empresaId],
    }),
    index('archivos_desligados_linea_idx').on(t.lineaDeAjusteId),
    politicaPorEmpresa(),
  ],
);

import { sql } from 'drizzle-orm';
import { check, integer, primaryKey, text, uuid } from 'drizzle-orm/pg-core';
import { autoria, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { LIBROS, type Libro } from '../../dominio/impresion/libros.js';
import { esquemaContabilidad } from './esquema.tablas.js';

const enSql = (valores: readonly string[]) => sql.raw(valores.map((valor) => `'${valor}'`).join(', '));

/**
 * Los folios de cada libro de la empresa (`docs/modulos/diseno-contabilidad.md` §5.9): el último usado y la
 * habilitación vigente (resolución y rango habilitado). Una fila por empresa y libro, que nace al registrar la
 * habilitación o al primer folio. Una habilitación nueva reemplaza la anterior, que queda en la auditoría.
 */
export const folios = esquemaContabilidad.table(
  'folios',
  {
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    libro: text().$type<Libro>().notNull(),
    ultimoFolio: integer().notNull().default(0),
    resolucionDeHabilitacion: text(),
    folioHabilitadoDesde: integer(),
    folioHabilitadoHasta: integer(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    primaryKey({ name: 'folios_pkey', columns: [t.empresaId, t.libro] }),
    check('folios_libro_valido', sql`${t.libro} in (${enSql(LIBROS)})`),
    check('folios_ultimo_no_negativo', sql`${t.ultimoFolio} >= 0`),
    check(
      'folios_habilitacion_completa',
      sql`(${t.resolucionDeHabilitacion} is null) = (${t.folioHabilitadoDesde} is null) and (${t.folioHabilitadoDesde} is null) = (${t.folioHabilitadoHasta} is null)`,
    ),
    check(
      'folios_resolucion_larga',
      sql`${t.resolucionDeHabilitacion} is null or char_length(btrim(${t.resolucionDeHabilitacion})) between 1 and 60`,
    ),
    check(
      'folios_rango_valido',
      sql`${t.folioHabilitadoDesde} is null or (${t.folioHabilitadoDesde} >= 1 and ${t.folioHabilitadoDesde} <= ${t.folioHabilitadoHasta})`,
    ),
    check(
      'folios_ultimo_dentro_del_rango',
      sql`${t.folioHabilitadoHasta} is null or ${t.ultimoFolio} <= ${t.folioHabilitadoHasta}`,
    ),
    politicaPorEmpresa(),
  ],
);

import { sql } from 'drizzle-orm';
import { check, date, integer, text, uuid } from 'drizzle-orm/pg-core';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { esquemaInventarios } from './esquema.tablas.js';

/**
 * Las autorizaciones del Libro de inventarios de cada empresa (§5.21); la seguridad por empresa (RLS) oculta las de
 * otras. Que dos rangos de folios de una empresa no se traslapen lo garantiza una restricción de exclusión
 * (`autorizaciones_del_libro_sin_traslape`) que crea la migración `0021_inv13_folios_sin_traslape`.
 */
export const autorizacionesDelLibro = esquemaInventarios.table(
  'autorizaciones_del_libro',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    numeroDeAutorizacion: text().notNull(),
    fechaDeAutorizacion: date().notNull(),
    folioDesde: integer().notNull(),
    folioHasta: integer().notNull(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    check('autorizaciones_del_libro_folios', sql`${t.folioDesde} >= 1 and ${t.folioDesde} <= ${t.folioHasta}`),
    politicaPorEmpresa(),
  ],
);

import { sql } from 'drizzle-orm';
import { check, date, foreignKey, index, unique, uuid } from 'drizzle-orm/pg-core';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { documentosDeCartera } from './documentos-de-cartera.tablas.js';
import { esquemaCuentasPorCobrar } from './esquema.tablas.js';

/**
 * Los tramos en que un comprobante estuvo sustituido por una factura que después se anuló (VCJ-9): desde el día en que
 * la factura entró a la cartera (`desde`) hasta el día de la anulación (`hasta`, sin contarlo). En un corte dentro del tramo cuenta la
 * factura y no el comprobante. Ligar, anular y volver a ligar deja un tramo por cada vez. Nunca cambian ni se borran.
 */
export const sustitucionesAnuladas = esquemaCuentasPorCobrar.table(
  'sustituciones_anuladas',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    documentoId: uuid().notNull(),
    sustituidoPorId: uuid().notNull(),
    desde: date().notNull(),
    hasta: date().notNull(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    foreignKey({
      name: 'sustituciones_anuladas_documento_fk',
      columns: [t.documentoId, t.empresaId],
      foreignColumns: [documentosDeCartera.id, documentosDeCartera.empresaId],
    }),
    foreignKey({
      name: 'sustituciones_anuladas_factura_fk',
      columns: [t.sustituidoPorId, t.empresaId],
      foreignColumns: [documentosDeCartera.id, documentosDeCartera.empresaId],
    }),
    // Una factura se deshace una sola vez.
    unique('sustituciones_anuladas_una_por_factura').on(t.documentoId, t.sustituidoPorId),
    index('sustituciones_anuladas_documento_idx').on(t.documentoId, t.empresaId),
    index('sustituciones_anuladas_factura_idx').on(t.sustituidoPorId, t.empresaId),
    check('sustituciones_anuladas_tramo_valido', sql`${t.hasta} >= ${t.desde}`),
    politicaPorEmpresa(),
  ],
);

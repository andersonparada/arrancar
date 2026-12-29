import { sql } from 'drizzle-orm';
import { boolean, check, foreignKey, index, integer, unique, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { documentos } from './documentos.tablas.js';
import { esquemaLibroDeCompras } from './esquema.tablas.js';

/**
 * Los recibos que respalda una factura que llegó después (FAC-LLEGA): una factura admite varios y cada recibo entra
 * completo en una sola. Las líneas de la factura son las de sus recibos, una detrás de otra: la línea `n` del recibo es
 * la `primera_linea + n - 1` de la factura. Al anular la factura la fila queda, con `vigente` en falso.
 */
export const recibosDeFactura = esquemaLibroDeCompras.table(
  'recibos_de_factura',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id),
    facturaId: uuid().notNull(),
    reciboId: uuid().notNull(),
    primeraLinea: integer().notNull(),
    vigente: boolean().notNull().default(true),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    check('recibos_de_factura_primera_linea_positiva', sql`${t.primeraLinea} >= 1`),
    check('recibos_de_factura_distintos', sql`${t.facturaId} <> ${t.reciboId}`),
    unique('recibos_de_factura_unico').on(t.facturaId, t.reciboId),
    foreignKey({
      name: 'recibos_de_factura_factura_fk',
      columns: [t.facturaId, t.empresaId],
      foreignColumns: [documentos.id, documentos.empresaId],
    }),
    foreignKey({
      name: 'recibos_de_factura_recibo_fk',
      columns: [t.reciboId, t.empresaId],
      foreignColumns: [documentos.id, documentos.empresaId],
    }),
    uniqueIndex('recibos_de_factura_un_respaldo_vigente')
      .on(t.reciboId)
      .where(sql`${t.vigente}`),
    index('recibos_de_factura_recibo_idx').on(t.reciboId),
    politicaPorEmpresa(),
  ],
);

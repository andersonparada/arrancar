import { sql } from 'drizzle-orm';
import { check, foreignKey, index, numeric, unique, uuid } from 'drizzle-orm/pg-core';
import { politicaPorAlcanceOSi } from '../../../core/base-datos/alcance.js';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { lotes } from '../../../inventarios/infraestructura/persistencia/lotes.tablas.js';
import { ALCANCE_DE_CAJAS } from './alcance-de-cajas.js';
import { esquemaCuentasPorCobrar } from './esquema.tablas.js';
import { lineasDeVenta } from './lineas-de-venta.tablas.js';

/** La línea se ve: en la caja directa, quien entrega puede no ser quien la vendió. */
const LA_LINEA_SE_VE = 'exists (select 1 from cuentas_por_cobrar.lineas_de_venta l where l.id = linea_id)';

/**
 * El lote que se eligió al vender o al entregar cada línea, aunque quede por descargar (entonces el kardex aún no lo
 * dice). Solo se agrega: lo que de verdad salió se lee del documento de Inventarios.
 */
export const lotesDeLineaDeVenta = esquemaCuentasPorCobrar.table(
  'lotes_de_linea_de_venta',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    lineaId: uuid().notNull(),
    cajaId: uuid().notNull(),
    loteId: uuid().notNull(),
    cantidad: numeric({ precision: 14, scale: 4 }).notNull(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    foreignKey({
      name: 'lotes_de_linea_de_venta_linea_fk',
      columns: [t.lineaId, t.empresaId],
      foreignColumns: [lineasDeVenta.id, lineasDeVenta.empresaId],
    }),
    foreignKey({
      name: 'lotes_de_linea_de_venta_lote_fk',
      columns: [t.loteId, t.empresaId],
      foreignColumns: [lotes.id, lotes.empresaId],
    }),
    unique('lotes_de_linea_de_venta_unico').on(t.lineaId, t.loteId),
    index('lotes_de_linea_de_venta_lote_idx').on(t.loteId),
    check('lotes_de_linea_de_venta_cantidad_positiva', sql`${t.cantidad} > 0`),
    politicaPorEmpresa(),
    politicaPorAlcanceOSi(ALCANCE_DE_CAJAS, 'caja_id', LA_LINEA_SE_VE),
  ],
);

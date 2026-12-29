import { sql } from 'drizzle-orm';
import { check, foreignKey, index, numeric, text, unique, uuid } from 'drizzle-orm/pg-core';
import { politicaPorAlcanceOSi } from '../../../core/base-datos/alcance.js';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { documentos as documentosDeInventario } from '../../../inventarios/infraestructura/persistencia/documentos.tablas.js';
import { ALCANCE_DE_CAJAS } from './alcance-de-cajas.js';
import type { ClaseDeCaja } from './cajas.tablas.js';
import { lineasDeDevolucion } from './devoluciones-de-venta.tablas.js';
import { esquemaCuentasPorCobrar } from './esquema.tablas.js';

/**
 * Los ingredientes que regresaron al devolver algo hecho al momento (PRO-4b): uno por movimiento de la salida, con el
 * documento de Inventarios que lo regresó. El id es el origen de ese documento. Solo se agregan.
 */
export const insumosDevueltos = esquemaCuentasPorCobrar.table(
  'insumos_devueltos',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    lineaDeDevolucionId: uuid().notNull(),
    ventaId: uuid().notNull(),
    cajaId: uuid().notNull(),
    claseDeCaja: text().$type<ClaseDeCaja>().notNull(),
    movimientoDeSalidaId: uuid().notNull(),
    cantidadBase: numeric({ precision: 14, scale: 4 }).notNull(),
    documentoDeInventarioId: uuid().notNull(),
    costoAlRegistrar: numeric({ precision: 14, scale: 2 }).notNull(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    foreignKey({
      name: 'insumos_devueltos_linea_fk',
      columns: [t.lineaDeDevolucionId, t.empresaId],
      foreignColumns: [lineasDeDevolucion.id, lineasDeDevolucion.empresaId],
    }),
    foreignKey({
      name: 'insumos_devueltos_documento_fk',
      columns: [t.documentoDeInventarioId, t.empresaId],
      foreignColumns: [documentosDeInventario.id, documentosDeInventario.empresaId],
    }),
    unique('insumos_devueltos_salida_unica').on(t.lineaDeDevolucionId, t.movimientoDeSalidaId),
    index('insumos_devueltos_documento_idx').on(t.documentoDeInventarioId),
    check('insumos_devueltos_cantidad_positiva', sql`${t.cantidadBase} > 0`),
    politicaPorEmpresa(),
    politicaPorAlcanceOSi(
      ALCANCE_DE_CAJAS,
      'caja_id',
      `clase_de_caja = 'directa' and exists (select 1 from cuentas_por_cobrar.ventas v where v.id = insumos_devueltos.venta_id)`,
    ),
  ],
);

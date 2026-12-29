import { date, foreignKey, index, uuid } from 'drizzle-orm/pg-core';
import { autoria, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { esquemaCuentasPorCobrar } from './esquema.tablas.js';
import { ventas } from './ventas.tablas.js';

/** Las ventas cuyo ajuste de fin de mes ya se confirmó: una vez por venta, solo se agrega. */
export const ajustesSinFactura = esquemaCuentasPorCobrar.table(
  'ajustes_sin_factura',
  {
    ventaId: uuid().primaryKey(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    /** El último día del mes que se ajustó. */
    fecha: date().notNull(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    foreignKey({
      name: 'ajustes_sin_factura_venta_fk',
      columns: [t.ventaId, t.empresaId],
      foreignColumns: [ventas.id, ventas.empresaId],
    }),
    index('ajustes_sin_factura_empresa_idx').on(t.empresaId, t.fecha),
    politicaPorEmpresa(),
  ],
);

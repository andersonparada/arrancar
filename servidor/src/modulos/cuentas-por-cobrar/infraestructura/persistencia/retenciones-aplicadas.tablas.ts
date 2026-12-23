import { sql } from 'drizzle-orm';
import { boolean, check, foreignKey, index, numeric, unique, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { cobros } from './cobros.tablas.js';
import { columnasDeMoneda, soloQuetzales } from './compartido.js';
import { documentosDeCartera } from './documentos-de-cartera.tablas.js';
import { esquemaCuentasPorCobrar } from './esquema.tablas.js';

/**
 * Una retención recibida que un cobro descuenta de un cargo (§6.6 de cartera): el cliente retuvo y entregó su
 * constancia, así que el saldo baja sin dinero. El monto se copia de la retención. Una retención baja el saldo una
 * sola vez. `retencion_recibida_id` apunta a `libro_de_ventas.retenciones_recibidas`, **sin llave por ahora**: esa
 * tabla llega con LV-3, y su llave compuesta `(retencion_recibida_id, empresa_id)` se agrega entonces.
 */
export const retencionesAplicadas = esquemaCuentasPorCobrar.table(
  'retenciones_aplicadas',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    cobroId: uuid().notNull(),
    cargoId: uuid().notNull(),
    clienteId: uuid().notNull(),
    retencionRecibidaId: uuid().notNull(),
    monto: numeric({ precision: 14, scale: 2 }).notNull(),
    vigente: boolean().notNull().default(true),
    ...columnasDeMoneda(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    foreignKey({
      name: 'retenciones_aplicadas_cobro_fk',
      columns: [t.cobroId, t.empresaId, t.clienteId],
      foreignColumns: [cobros.id, cobros.empresaId, cobros.clienteId],
    }),
    foreignKey({
      name: 'retenciones_aplicadas_cargo_fk',
      columns: [t.cargoId, t.empresaId, t.clienteId],
      foreignColumns: [documentosDeCartera.id, documentosDeCartera.empresaId, documentosDeCartera.clienteId],
    }),
    unique('retenciones_aplicadas_id_empresa_unico').on(t.id, t.empresaId),
    uniqueIndex('retenciones_aplicadas_retencion_unica')
      .on(t.retencionRecibidaId)
      .where(sql`${t.vigente}`),
    // Completo: un reporte a una fecha también lee lo que ya no está vigente.
    index('retenciones_aplicadas_cargo_idx').on(t.cargoId),
    index('retenciones_aplicadas_cobro_idx').on(t.cobroId),
    check('retenciones_aplicadas_monto_positivo', sql`${t.monto} > 0`),
    soloQuetzales('retenciones_aplicadas_solo_quetzales', t),
    politicaPorEmpresa(),
  ],
);

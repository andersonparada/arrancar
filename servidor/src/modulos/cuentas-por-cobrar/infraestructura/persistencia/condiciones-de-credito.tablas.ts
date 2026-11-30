import { sql } from 'drizzle-orm';
import { check, foreignKey, index, numeric, primaryKey, smallint, uuid } from 'drizzle-orm/pg-core';
import { autoria, deLaTransaccion, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { clientes } from '../../../terceros/infraestructura/persistencia/clientes.tablas.js';
import { esquemaCuentasPorCobrar } from './esquema.tablas.js';

/**
 * El crédito que cada empresa le da a un cliente (§24.10-O, VU-P9 = a): días de crédito (`null` es el plazo por
 * omisión y `0`, contado) y límite (`null` es sin límite). Es por empresa y no por cuenta: con tres empresas, un
 * cliente no puede deber el triple del límite de una. Nunca se borra una fila: vaciar el campo guarda `null`.
 */
export const condicionesDeCredito = esquemaCuentasPorCobrar.table(
  'condiciones_de_credito',
  {
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    clienteId: uuid().notNull(),
    cuentaId: uuid().notNull().default(deLaTransaccion.cuenta()),
    diasDeCredito: smallint(),
    limiteDeCredito: numeric({ precision: 14, scale: 2 }),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    primaryKey({ name: 'condiciones_de_credito_pk', columns: [t.empresaId, t.clienteId] }),
    foreignKey({
      name: 'condiciones_de_credito_cuenta_fk',
      columns: [t.empresaId, t.cuentaId],
      foreignColumns: [empresas.id, empresas.cuentaId],
    }),
    foreignKey({
      name: 'condiciones_de_credito_cliente_fk',
      columns: [t.clienteId, t.cuentaId],
      foreignColumns: [clientes.id, clientes.cuentaId],
    }),
    check('condiciones_de_credito_dias_rango', sql`${t.diasDeCredito} is null or ${t.diasDeCredito} between 0 and 365`),
    check('condiciones_de_credito_limite_positivo', sql`${t.limiteDeCredito} is null or ${t.limiteDeCredito} > 0`),
    index('condiciones_de_credito_cuenta_cliente_idx').on(t.cuentaId, t.clienteId),
    politicaPorEmpresa(),
  ],
);

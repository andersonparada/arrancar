import { sql } from 'drizzle-orm';
import { check, date, foreignKey, index, integer, numeric, text, unique, uuid } from 'drizzle-orm/pg-core';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { cobros } from './cobros.tablas.js';
import { columnasDeAnulacion, largo, restriccionesDeAnulacion } from './compartido.js';
import { documentosDeCartera } from './documentos-de-cartera.tablas.js';
import { esquemaCuentasPorCobrar } from './esquema.tablas.js';

/**
 * Cruce de saldo entre clases (§24.8-I): un recibo de control no paga un DTE, ni al revés, salvo con este documento
 * de aplicación, numerado y auditado (correlativo `cuentas-por-cobrar.cruces`). Une un cobro y un cargo del mismo
 * cliente; el recibo original no se reescribe. La aplicación que nace de un cruce apunta a él. Nunca se borra.
 */
export const crucesDeSaldo = esquemaCuentasPorCobrar.table(
  'cruces_de_saldo',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    numero: integer().notNull(),
    anioDeNumero: integer().notNull(),
    clienteId: uuid().notNull(),
    cobroId: uuid().notNull(),
    cargoId: uuid().notNull(),
    monto: numeric({ precision: 14, scale: 2 }).notNull(),
    fecha: date().notNull(),
    motivo: text().notNull(),
    estado: text().$type<'vigente' | 'anulado'>().notNull().default('vigente'),
    ...columnasDeAnulacion(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    foreignKey({
      name: 'cruces_de_saldo_cobro_fk',
      columns: [t.cobroId, t.empresaId, t.clienteId],
      foreignColumns: [cobros.id, cobros.empresaId, cobros.clienteId],
    }),
    foreignKey({
      name: 'cruces_de_saldo_cargo_fk',
      columns: [t.cargoId, t.empresaId, t.clienteId],
      foreignColumns: [documentosDeCartera.id, documentosDeCartera.empresaId, documentosDeCartera.clienteId],
    }),
    unique('cruces_de_saldo_id_empresa_unico').on(t.id, t.empresaId),
    unique('cruces_de_saldo_id_cobro_cargo_unico').on(t.id, t.empresaId, t.cobroId, t.cargoId),
    unique('cruces_de_saldo_numero_unico').on(t.empresaId, t.anioDeNumero, t.numero),
    index('cruces_de_saldo_cobro_idx').on(t.cobroId),
    index('cruces_de_saldo_cargo_idx').on(t.cargoId),
    check('cruces_de_saldo_monto_positivo', sql`${t.monto} > 0`),
    check('cruces_de_saldo_numero_positivo', sql`${t.numero} > 0 and ${t.anioDeNumero} >= 0`),
    check('cruces_de_saldo_estado_valido', sql`${t.estado} in ('vigente', 'anulado')`),
    largo('cruces_de_saldo_motivo_largo', t.motivo, 300),
    ...restriccionesDeAnulacion('cruces_de_saldo', t, 'anulado'),
    politicaPorEmpresa(),
  ],
);

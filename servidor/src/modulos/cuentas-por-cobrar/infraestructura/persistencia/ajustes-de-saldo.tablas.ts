import { sql } from 'drizzle-orm';
import {
  check,
  date,
  foreignKey,
  index,
  numeric,
  text,
  unique,
  uuid,
  type AnyPgColumn,
  type ForeignKeyBuilder,
} from 'drizzle-orm/pg-core';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { cobros } from './cobros.tablas.js';
import {
  columnasDeAnulacion,
  columnasDeMoneda,
  largo,
  lista,
  restriccionesDeAnulacion,
  soloQuetzales,
} from './compartido.js';
import { documentosDeCartera } from './documentos-de-cartera.tablas.js';
import { esquemaCuentasPorCobrar } from './esquema.tablas.js';

export const CAUSAS_DE_AJUSTE = ['diferencia_menor', 'baja_de_abono'] as const;
export type CausaDeAjuste = (typeof CAUSAS_DE_AJUSTE)[number];

const columnasAjustesDeSaldo = {
  id: idPrimario(),
  empresaId: uuid()
    .notNull()
    .references(() => empresas.id, { onDelete: 'cascade' }),
  clienteId: uuid().notNull(),
  documentoId: uuid().notNull(),
  monto: numeric({ precision: 14, scale: 2 }).notNull(),
  fecha: date().notNull(),
  causa: text().$type<CausaDeAjuste>().notNull(),
  motivo: text().notNull(),
  cobroId: uuid(),
  trasladadoDeId: uuid(),
  ...columnasDeMoneda(),
  estado: text().$type<'vigente' | 'anulado'>().notNull().default('vigente'),
  ...columnasDeAnulacion(),
  ...marcasDeTiempo,
  ...autoria,
};

type TAjustesDeSaldo = Record<keyof typeof columnasAjustesDeSaldo, AnyPgColumn>;
const llavesAjustesDeSaldo = (t: TAjustesDeSaldo): ForeignKeyBuilder[] => [
  foreignKey({
    name: 'ajustes_de_saldo_documento_fk',
    columns: [t.documentoId, t.empresaId, t.clienteId],
    foreignColumns: [documentosDeCartera.id, documentosDeCartera.empresaId, documentosDeCartera.clienteId],
  }),
  foreignKey({
    name: 'ajustes_de_saldo_cobro_fk',
    columns: [t.cobroId, t.empresaId, t.clienteId],
    foreignColumns: [cobros.id, cobros.empresaId, cobros.clienteId],
  }),
  foreignKey({
    name: 'ajustes_de_saldo_trasladado_de_fk',
    columns: [t.trasladadoDeId, t.empresaId],
    foreignColumns: [t.id, t.empresaId],
  }),
];
const indicesAjustesDeSaldo = (t: TAjustesDeSaldo) => [
  unique('ajustes_de_saldo_id_empresa_unico').on(t.id, t.empresaId),
  index('ajustes_de_saldo_documento_idx').on(t.documentoId),
  index('ajustes_de_saldo_fecha_idx').on(t.empresaId, t.fecha),
  index('ajustes_de_saldo_cobro_idx')
    .on(t.cobroId)
    .where(sql`${t.cobroId} is not null`),
  index('ajustes_de_saldo_trasladado_de_idx')
    .on(t.trasladadoDeId)
    .where(sql`${t.trasladadoDeId} is not null`),
];
const restriccionesAjustesDeSaldo = (t: TAjustesDeSaldo) => [
  check('ajustes_de_saldo_monto_positivo', sql`${t.monto} > 0`),
  check('ajustes_de_saldo_causa_valida', sql`${t.causa} in (${lista(CAUSAS_DE_AJUSTE)})`),
  check('ajustes_de_saldo_cobro_solo_en_diferencia', sql`${t.cobroId} is null or ${t.causa} = 'diferencia_menor'`),
  check('ajustes_de_saldo_estado_valido', sql`${t.estado} in ('vigente', 'anulado')`),
  largo('ajustes_de_saldo_motivo_largo', t.motivo, 300),
  soloQuetzales('ajustes_de_saldo_solo_quetzales', t),
  ...restriccionesDeAnulacion('ajustes_de_saldo', t, 'anulado'),
];

/**
 * Baja del saldo de un cargo (diferencia menor al cobrar) o del saldo libre de un abono (§6.8 de cartera). La
 * diferencia menor nace de un cobro y se anula con él; el tope sale de la configuración. No sustituye la nota de
 * crédito. `trasladado_de_id` dice de qué ajuste viene al trasladar la deuda (§24.8-G). Nunca se borra.
 */
export const ajustesDeSaldo = esquemaCuentasPorCobrar.table('ajustes_de_saldo', columnasAjustesDeSaldo, (t) => [
  ...llavesAjustesDeSaldo(t),
  ...indicesAjustesDeSaldo(t),
  ...restriccionesAjustesDeSaldo(t),
  politicaPorEmpresa(),
]);

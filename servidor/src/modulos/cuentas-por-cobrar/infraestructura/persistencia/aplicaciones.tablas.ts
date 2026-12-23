import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  date,
  foreignKey,
  index,
  numeric,
  unique,
  uniqueIndex,
  uuid,
  type AnyPgColumn,
  type ForeignKeyBuilder,
} from 'drizzle-orm/pg-core';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { cobros } from './cobros.tablas.js';
import { columnasDeMoneda, soloQuetzales } from './compartido.js';
import { crucesDeSaldo } from './cruces-de-saldo.tablas.js';
import { documentosDeCartera } from './documentos-de-cartera.tablas.js';
import { esquemaCuentasPorCobrar } from './esquema.tablas.js';

const columnasAplicacionesDeCobros = {
  id: idPrimario(),
  empresaId: uuid()
    .notNull()
    .references(() => empresas.id, { onDelete: 'cascade' }),
  cobroId: uuid().notNull(),
  cargoId: uuid().notNull(),
  clienteId: uuid().notNull(),
  monto: numeric({ precision: 14, scale: 2 }).notNull(),
  /** La del cobro o la de la reaplicación del saldo a favor. */
  fecha: date().notNull(),
  vigente: boolean().notNull().default(true),
  trasladadaDeId: uuid(),
  cruceId: uuid(),
  ...columnasDeMoneda(),
  ...marcasDeTiempo,
  ...autoria,
};

type TAplicacionesDeCobros = Record<keyof typeof columnasAplicacionesDeCobros, AnyPgColumn>;
const llavesAplicacionesDeCobros = (t: TAplicacionesDeCobros): ForeignKeyBuilder[] => [
  foreignKey({
    name: 'aplicaciones_de_cobros_cobro_fk',
    columns: [t.cobroId, t.empresaId, t.clienteId],
    foreignColumns: [cobros.id, cobros.empresaId, cobros.clienteId],
  }),
  foreignKey({
    name: 'aplicaciones_de_cobros_cargo_fk',
    columns: [t.cargoId, t.empresaId, t.clienteId],
    foreignColumns: [documentosDeCartera.id, documentosDeCartera.empresaId, documentosDeCartera.clienteId],
  }),
  foreignKey({
    name: 'aplicaciones_de_cobros_trasladada_de_fk',
    columns: [t.trasladadaDeId, t.empresaId],
    foreignColumns: [t.id, t.empresaId],
  }),
  foreignKey({
    name: 'aplicaciones_de_cobros_cruce_fk',
    columns: [t.cruceId, t.empresaId, t.cobroId, t.cargoId],
    foreignColumns: [crucesDeSaldo.id, crucesDeSaldo.empresaId, crucesDeSaldo.cobroId, crucesDeSaldo.cargoId],
  }),
];
const indicesAplicacionesDeCobros = (t: TAplicacionesDeCobros) => [
  unique('aplicaciones_de_cobros_id_empresa_unico').on(t.id, t.empresaId),
  uniqueIndex('aplicaciones_de_cobros_vigente_unico')
    .on(t.cobroId, t.cargoId)
    .where(sql`${t.vigente} and ${t.trasladadaDeId} is null`),
  // Completo: un reporte a una fecha también lee lo que ya no está vigente.
  index('aplicaciones_de_cobros_cargo_idx').on(t.cargoId),
  index('aplicaciones_de_cobros_cobro_idx').on(t.cobroId),
  index('aplicaciones_de_cobros_cruce_idx')
    .on(t.cruceId)
    .where(sql`${t.cruceId} is not null`),
  index('aplicaciones_de_cobros_trasladada_idx')
    .on(t.trasladadaDeId)
    .where(sql`${t.trasladadaDeId} is not null`),
];
const restriccionesAplicacionesDeCobros = (t: TAplicacionesDeCobros) => [
  check('aplicaciones_de_cobros_monto_positivo', sql`${t.monto} > 0`),
  soloQuetzales('aplicaciones_de_cobros_solo_quetzales', t),
];

/**
 * Lo que un cobro paga de un cargo (§6.4 de cartera). La base garantiza que el cargo es del cliente del cobro; que el
 * monto no pase del saldo ni la suma del cobro lo cuida el dominio con las filas bloqueadas. `vigente` pasa a falso al
 * anular o rechazar el cobro o al quitar la aplicación. `trasladada_de_id` dice de qué aplicación viene (al trasladar
 * la deuda a una factura, §6.4; dos comprobantes pagados con el mismo cobro dejan dos filas en la factura, por eso
 * el único vigente no cuenta las trasladadas); `cruce_id` es el cruce que autorizó pagar un cargo de otra clase (§24.8-I); la llave lo ata al mismo cobro y cargo.
 */
export const aplicacionesDeCobros = esquemaCuentasPorCobrar.table(
  'aplicaciones_de_cobros',
  columnasAplicacionesDeCobros,
  (t) => [
    ...llavesAplicacionesDeCobros(t),
    ...indicesAplicacionesDeCobros(t),
    ...restriccionesAplicacionesDeCobros(t),
    politicaPorEmpresa(),
  ],
);

const columnasAplicacionesDeAbonos = {
  id: idPrimario(),
  empresaId: uuid()
    .notNull()
    .references(() => empresas.id, { onDelete: 'cascade' }),
  abonoId: uuid().notNull(),
  cargoId: uuid().notNull(),
  clienteId: uuid().notNull(),
  monto: numeric({ precision: 14, scale: 2 }).notNull(),
  fecha: date().notNull(),
  vigente: boolean().notNull().default(true),
  trasladadaDeId: uuid(),
  ...columnasDeMoneda(),
  ...marcasDeTiempo,
  ...autoria,
};

type TAplicacionesDeAbonos = Record<keyof typeof columnasAplicacionesDeAbonos, AnyPgColumn>;
const llavesAplicacionesDeAbonos = (t: TAplicacionesDeAbonos): ForeignKeyBuilder[] => [
  foreignKey({
    name: 'aplicaciones_de_abonos_abono_fk',
    columns: [t.abonoId, t.empresaId, t.clienteId],
    foreignColumns: [documentosDeCartera.id, documentosDeCartera.empresaId, documentosDeCartera.clienteId],
  }),
  foreignKey({
    name: 'aplicaciones_de_abonos_cargo_fk',
    columns: [t.cargoId, t.empresaId, t.clienteId],
    foreignColumns: [documentosDeCartera.id, documentosDeCartera.empresaId, documentosDeCartera.clienteId],
  }),
  foreignKey({
    name: 'aplicaciones_de_abonos_trasladada_de_fk',
    columns: [t.trasladadaDeId, t.empresaId],
    foreignColumns: [t.id, t.empresaId],
  }),
];
const indicesAplicacionesDeAbonos = (t: TAplicacionesDeAbonos) => [
  unique('aplicaciones_de_abonos_id_empresa_unico').on(t.id, t.empresaId),
  uniqueIndex('aplicaciones_de_abonos_vigente_unico')
    .on(t.abonoId, t.cargoId)
    .where(sql`${t.vigente} and ${t.trasladadaDeId} is null`),
  // Completo: un reporte a una fecha también lee lo que ya no está vigente.
  index('aplicaciones_de_abonos_cargo_idx').on(t.cargoId),
  index('aplicaciones_de_abonos_abono_idx').on(t.abonoId),
  index('aplicaciones_de_abonos_trasladada_idx')
    .on(t.trasladadaDeId)
    .where(sql`${t.trasladadaDeId} is not null`),
];
const restriccionesAplicacionesDeAbonos = (t: TAplicacionesDeAbonos) => [
  check('aplicaciones_de_abonos_monto_positivo', sql`${t.monto} > 0`),
  check('aplicaciones_de_abonos_distintos', sql`${t.abonoId} <> ${t.cargoId}`),
  soloQuetzales('aplicaciones_de_abonos_solo_quetzales', t),
];

/**
 * Lo que una nota de crédito o de abono rebaja de un cargo (§6.5 de cartera). Al recibir una nota con documento
 * afectado se aplica sola hasta el saldo; el resto queda libre. Como las aplicaciones de cobros, se desactiva y no se
 * borra, y puede venir de un traslado.
 */
export const aplicacionesDeAbonos = esquemaCuentasPorCobrar.table(
  'aplicaciones_de_abonos',
  columnasAplicacionesDeAbonos,
  (t) => [
    ...llavesAplicacionesDeAbonos(t),
    ...indicesAplicacionesDeAbonos(t),
    ...restriccionesAplicacionesDeAbonos(t),
    politicaPorEmpresa(),
  ],
);

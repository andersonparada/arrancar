import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  date,
  foreignKey,
  index,
  integer,
  numeric,
  text,
  timestamp,
  unique,
  uuid,
  type AnyPgColumn,
  type ForeignKeyBuilder,
} from 'drizzle-orm/pg-core';
import { movimientos as movimientosDeBancos } from '../../../bancos/infraestructura/persistencia/movimientos.tablas.js';
import {
  autoria,
  deLaTransaccion,
  idPrimario,
  marcasDeTiempo,
  politicaPorEmpresa,
} from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { usuarios } from '../../../core/identidad/infraestructura/persistencia/usuarios.tablas.js';
import { clientes } from '../../../terceros/infraestructura/persistencia/clientes.tablas.js';
import { MEDIOS_DE_DEVOLUCION, type MedioDeDevolucion } from '../../dominio/medios-de-devolucion.js';
import { autorizacionesDeCaja } from './autorizaciones-de-caja.tablas.js';
import { cobros } from './cobros.tablas.js';
import {
  columnasDeAnulacion,
  columnasDeMoneda,
  largo,
  largoOpcional,
  lista,
  restriccionesDeAnulacion,
  soloQuetzales,
} from './compartido.js';
import { documentosDeCartera } from './documentos-de-cartera.tablas.js';
import { indicesDeLaMercaderiaDevuelta, llavesDeLaMercaderiaDevuelta } from './devoluciones-de-mercaderia.llaves.js';
import { esquemaCuentasPorCobrar } from './esquema.tablas.js';

const columnasDevoluciones = {
  id: idPrimario(),
  empresaId: uuid()
    .notNull()
    .references(() => empresas.id, { onDelete: 'cascade' }),
  cuentaId: uuid().notNull().default(deLaTransaccion.cuenta()),
  numero: integer().notNull(),
  anioDeNumero: integer().notNull(),
  clienteId: uuid().notNull(),
  fecha: date().notNull(),
  monto: numeric({ precision: 14, scale: 2 }).notNull(),
  medio: text().$type<MedioDeDevolucion>().notNull(),
  referencia: text(),
  recibidoPor: text(),
  /** Como se llamaba el cliente al devolverle; nulo en las anteriores a la constancia. */
  nombreDelCliente: text(),
  /** Siempre el usuario de la sesión. */
  registradaPorNombre: text(),
  /** Si el dinero lo entregó otra persona. */
  entregadoPor: text(),
  autorizacionId: uuid(),
  /** El dueño la hizo sin otra persona (CXC-DG §8). */
  laHizoElDueno: boolean().notNull().default(false),
  /** Cuándo se abrió por primera vez la constancia: las siguientes dicen «Reimpresión». */
  constanciaEmitidaEn: timestamp({ withTimezone: true }),
  hojaArchivadaEn: timestamp({ withTimezone: true }),
  hojaArchivadaPor: uuid().references(() => usuarios.id),
  movimientoId: uuid(),
  /** La devolución de mercadería de la que sale este dinero (VCJ-14) y el movimiento de caja que lo entregó. */
  devolucionDeVentaId: uuid(),
  movimientoDeCajaId: uuid(),
  motivo: text().notNull(),
  ...columnasDeMoneda(),
  estado: text().$type<'vigente' | 'anulado'>().notNull().default('vigente'),
  ...columnasDeAnulacion(),
  ...marcasDeTiempo,
  ...autoria,
};

type TDevoluciones = Record<keyof typeof columnasDevoluciones, AnyPgColumn>;
const llavesDevoluciones = (t: TDevoluciones): ForeignKeyBuilder[] => [
  foreignKey({
    name: 'devoluciones_cuenta_fk',
    columns: [t.empresaId, t.cuentaId],
    foreignColumns: [empresas.id, empresas.cuentaId],
  }),
  foreignKey({
    name: 'devoluciones_cliente_fk',
    columns: [t.clienteId, t.cuentaId],
    foreignColumns: [clientes.id, clientes.cuentaId],
  }),
  foreignKey({
    name: 'devoluciones_movimiento_fk',
    columns: [t.movimientoId, t.empresaId],
    foreignColumns: [movimientosDeBancos.id, movimientosDeBancos.empresaId],
  }),
  ...llavesDeLaMercaderiaDevuelta(t),
  foreignKey({
    name: 'devoluciones_autorizacion_fk',
    columns: [t.autorizacionId, t.empresaId],
    foreignColumns: [autorizacionesDeCaja.id, autorizacionesDeCaja.empresaId],
  }),
];
const indicesDevoluciones = (t: TDevoluciones) => [
  ...indicesDeLaMercaderiaDevuelta(t),
  unique('devoluciones_id_empresa_unico').on(t.id, t.empresaId),
  unique('devoluciones_id_cliente_unico').on(t.id, t.empresaId, t.clienteId),
  unique('devoluciones_numero_unico').on(t.empresaId, t.anioDeNumero, t.numero),
  index('devoluciones_cliente_idx').on(t.empresaId, t.clienteId, t.fecha),
  index('devoluciones_fecha_idx').on(t.empresaId, t.fecha),
  index('devoluciones_movimiento_idx')
    .on(t.movimientoId)
    .where(sql`${t.movimientoId} is not null`),
];
const restriccionesDevoluciones = (t: TDevoluciones) => [
  check('devoluciones_monto_positivo', sql`${t.monto} > 0`),
  check('devoluciones_numero_positivo', sql`${t.numero} > 0 and ${t.anioDeNumero} >= 0`),
  check('devoluciones_estado_valido', sql`${t.estado} in ('vigente', 'anulado')`),
  largo('devoluciones_motivo_largo', t.motivo, 300),
  check('devoluciones_medio_valido', sql`${t.medio} in (${lista(MEDIOS_DE_DEVOLUCION)})`),
  check(
    'devoluciones_movimiento_del_medio',
    sql`${t.movimientoId} is null or ${t.medio} in ('cheque', 'nota_de_debito')`,
  ),
  check('devoluciones_nota_con_movimiento', sql`${t.medio} <> 'nota_de_debito' or ${t.movimientoId} is not null`),
  check(
    'devoluciones_referencia_sin_movimiento',
    sql`${t.movimientoId} is not null or ${t.medio} = 'efectivo' or ${t.referencia} is not null`,
  ),
  largoOpcional('devoluciones_referencia_larga', t.referencia, 100),
  largoOpcional('devoluciones_recibido_por_largo', t.recibidoPor, 150),
  largoOpcional('devoluciones_nombre_del_cliente_largo', t.nombreDelCliente, 200),
  largoOpcional('devoluciones_registrada_por_largo', t.registradaPorNombre, 150),
  largoOpcional('devoluciones_entregado_por_largo', t.entregadoPor, 150),
  check('devoluciones_hoja_con_quien', sql`num_nulls(${t.hojaArchivadaEn}, ${t.hojaArchivadaPor}) in (0, 2)`),
  soloQuetzales('devoluciones_solo_quetzales', t),
  ...restriccionesDeAnulacion('devoluciones', t, 'anulado'),
];

/**
 * Devolución de un saldo a favor al cliente (§6.7 de cartera): cada una lleva su medio, quién recibió el dinero y, si
 * salió de un cobro directo, la autorización usada. El cheque y la nota de débito de Bancos se crean por orden con el
 * concepto `devolucion_a_cliente`. Correlativo `cuentas-por-cobrar.devoluciones`.
 * De qué saldo sale cada parte va en `devoluciones_de_saldo`. Nunca se borra: se anula con motivo.
 */
export const devoluciones = esquemaCuentasPorCobrar.table('devoluciones', columnasDevoluciones, (t) => [
  ...llavesDevoluciones(t),
  ...indicesDevoluciones(t),
  ...restriccionesDevoluciones(t),
  politicaPorEmpresa(),
]);

const columnasDevolucionesDeSaldo = {
  id: idPrimario(),
  empresaId: uuid()
    .notNull()
    .references(() => empresas.id, { onDelete: 'cascade' }),
  devolucionId: uuid().notNull(),
  clienteId: uuid().notNull(),
  cobroId: uuid(),
  abonoId: uuid(),
  monto: numeric({ precision: 14, scale: 2 }).notNull(),
  vigente: boolean().notNull().default(true),
  ...marcasDeTiempo,
  ...autoria,
};

type TDevolucionesDeSaldo = Record<keyof typeof columnasDevolucionesDeSaldo, AnyPgColumn>;
const llavesDevolucionesDeSaldo = (t: TDevolucionesDeSaldo): ForeignKeyBuilder[] => [
  foreignKey({
    name: 'devoluciones_de_saldo_devolucion_fk',
    columns: [t.devolucionId, t.empresaId, t.clienteId],
    foreignColumns: [devoluciones.id, devoluciones.empresaId, devoluciones.clienteId],
  }),
  foreignKey({
    name: 'devoluciones_de_saldo_cobro_fk',
    columns: [t.cobroId, t.empresaId, t.clienteId],
    foreignColumns: [cobros.id, cobros.empresaId, cobros.clienteId],
  }),
  foreignKey({
    name: 'devoluciones_de_saldo_abono_fk',
    columns: [t.abonoId, t.empresaId, t.clienteId],
    foreignColumns: [documentosDeCartera.id, documentosDeCartera.empresaId, documentosDeCartera.clienteId],
  }),
];
const indicesDevolucionesDeSaldo = (t: TDevolucionesDeSaldo) => [
  unique('devoluciones_de_saldo_id_cliente_unico').on(t.id, t.empresaId, t.clienteId),
  index('devoluciones_de_saldo_devolucion_idx').on(t.devolucionId),
  index('devoluciones_de_saldo_cobro_idx')
    .on(t.cobroId)
    .where(sql`${t.cobroId} is not null`),
  index('devoluciones_de_saldo_abono_idx')
    .on(t.abonoId)
    .where(sql`${t.abonoId} is not null`),
];
const restriccionesDevolucionesDeSaldo = (t: TDevolucionesDeSaldo) => [
  check('devoluciones_de_saldo_monto_positivo', sql`${t.monto} > 0`),
  check('devoluciones_de_saldo_un_origen', sql`num_nonnulls(${t.cobroId}, ${t.abonoId}) = 1`),
];

/**
 * De qué saldo a favor sale una devolución: de un cobro (dinero recibido de más) o de un abono (nota de crédito sin
 * aplicar), uno de los dos. Que la suma no pase del saldo libre lo cuida el dominio.
 */
export const devolucionesDeSaldo = esquemaCuentasPorCobrar.table(
  'devoluciones_de_saldo',
  columnasDevolucionesDeSaldo,
  (t) => [
    ...llavesDevolucionesDeSaldo(t),
    ...indicesDevolucionesDeSaldo(t),
    ...restriccionesDevolucionesDeSaldo(t),
    politicaPorEmpresa(),
  ],
);

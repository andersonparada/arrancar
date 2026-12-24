import { sql } from 'drizzle-orm';
import { foreignKey, index, unique, uniqueIndex } from 'drizzle-orm/pg-core';
import { movimientos as movimientosDeBancos } from '../../../bancos/infraestructura/persistencia/movimientos.tablas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { clientes } from '../../../terceros/infraestructura/persistencia/clientes.tablas.js';
import { autorizacionesDeCaja } from './autorizaciones-de-caja.tablas.js';
import type { ColumnasDeCobro as T } from './cobros.restricciones.js';
import { depositosDeEfectivo } from './depositos-de-efectivo.tablas.js';
import { movimientosDeCaja } from './movimientos-de-caja.tablas.js';
import { numeracionesDeControl } from './numeraciones-de-control.tablas.js';
import { pagosDeVenta } from './pagos-de-venta.tablas.js';
import { ventas } from './ventas.tablas.js';

/** Llaves compuestas hacia la empresa, el cliente y la numeración (§6.3, §25.3). */
export const llavesDeCobro = (t: T) => [
  foreignKey({
    name: 'cobros_cuenta_fk',
    columns: [t.empresaId, t.cuentaId],
    foreignColumns: [empresas.id, empresas.cuentaId],
  }),
  foreignKey({
    name: 'cobros_cliente_fk',
    columns: [t.clienteId, t.cuentaId],
    foreignColumns: [clientes.id, clientes.cuentaId],
  }),
  foreignKey({
    name: 'cobros_numeracion_fk',
    columns: [t.numeracionId, t.empresaId, t.documentoDeRecibo],
    foreignColumns: [numeracionesDeControl.id, numeracionesDeControl.empresaId, numeracionesDeControl.documento],
  }),
  foreignKey({
    name: 'cobros_autorizacion_de_anulacion_fk',
    columns: [t.autorizacionDeAnulacionId, t.empresaId],
    foreignColumns: [autorizacionesDeCaja.id, autorizacionesDeCaja.empresaId],
  }),
];

/** Llaves hacia la caja: una sola dirección, de `cobros` al movimiento o al pago (§24.8-L). */
export const llavesDeCaja = (t: T) => [
  foreignKey({
    name: 'cobros_movimiento_de_caja_fk',
    columns: [t.movimientoDeCajaId, t.cajaId, t.empresaId, t.tipoDeMovimientoDeCaja],
    foreignColumns: [
      movimientosDeCaja.id,
      movimientosDeCaja.cajaId,
      movimientosDeCaja.empresaId,
      movimientosDeCaja.tipo,
    ],
  }),
  foreignKey({
    name: 'cobros_pago_de_venta_fk',
    columns: [t.pagoDeVentaId, t.cajaId, t.empresaId],
    foreignColumns: [pagosDeVenta.id, pagosDeVenta.cajaId, pagosDeVenta.empresaId],
  }),
];

/** La venta del recibo: del mismo cliente y la misma empresa. */
export const llavesDeVenta = (t: T) => [
  foreignKey({
    name: 'cobros_venta_fk',
    columns: [t.ventaId, t.empresaId, t.clienteId],
    foreignColumns: [ventas.id, ventas.empresaId, ventas.clienteId],
  }),
];

/** Llaves hacia los movimientos de Bancos del depósito y del rechazo. */
export const llavesDeBancos = (t: T) => [
  foreignKey({
    name: 'cobros_movimiento_fk',
    columns: [t.movimientoId, t.empresaId],
    foreignColumns: [movimientosDeBancos.id, movimientosDeBancos.empresaId],
  }),
  foreignKey({
    name: 'cobros_movimiento_de_rechazo_fk',
    columns: [t.movimientoDeRechazoId, t.empresaId],
    foreignColumns: [movimientosDeBancos.id, movimientosDeBancos.empresaId],
  }),
];

/** Llave hacia el depósito de efectivo que ligó el recibo directo (§24.8-E). */
export const llavesDeDeposito = (t: T) => [
  foreignKey({
    name: 'cobros_deposito_de_efectivo_fk',
    columns: [t.depositoDeEfectivoId, t.empresaId],
    foreignColumns: [depositosDeEfectivo.id, depositosDeEfectivo.empresaId],
  }),
];

/** Únicos: un movimiento o pago por recibo, un número por numeración y un DTE de anticipo una sola vez. */
export const unicosDeCobro = (t: T) => [
  unique('cobros_id_empresa_unico').on(t.id, t.empresaId),
  unique('cobros_id_cliente_unico').on(t.id, t.empresaId, t.clienteId),
  uniqueIndex('cobros_numero_con_numeracion_unico')
    .on(t.empresaId, t.numeracionId, t.anioDeNumero, t.numero)
    .where(sql`${t.numeracionId} is not null`),
  uniqueIndex('cobros_numero_sin_numeracion_unico')
    .on(t.empresaId, t.anioDeNumero, t.numero)
    .where(sql`${t.numeracionId} is null`),
  uniqueIndex('cobros_deposito_unico')
    .on(t.movimientoId)
    .where(sql`${t.forma} = 'deposito'`),
  uniqueIndex('cobros_movimiento_de_caja_unico')
    .on(t.movimientoDeCajaId)
    .where(sql`${t.estado} in ('vigente', 'rechazado') and ${t.movimientoDeCajaId} is not null`),
  uniqueIndex('cobros_pago_de_venta_unico')
    .on(t.pagoDeVentaId)
    .where(sql`${t.estado} in ('vigente', 'rechazado') and ${t.pagoDeVentaId} is not null`),
  uniqueIndex('cobros_clave_de_idempotencia_unica')
    .on(t.empresaId, t.claveDeIdempotencia)
    .where(sql`${t.claveDeIdempotencia} is not null`),
  uniqueIndex('cobros_dte_de_anticipo_unico')
    .on(t.empresaId, t.autorizacionFelDeAnticipo)
    .where(sql`${t.autorizacionFelDeAnticipo} is not null and ${t.estado} in ('vigente', 'rechazado')`),
];

/** Índices del depósito de efectivo: los recibos de un depósito y el efectivo directo todavía pendiente. */
const indicesDeDeposito = (t: T) => [
  index('cobros_deposito_de_efectivo_idx')
    .on(t.depositoDeEfectivoId)
    .where(sql`${t.depositoDeEfectivoId} is not null`),
  index('cobros_directo_pendiente_idx')
    .on(t.empresaId, t.fecha)
    .where(
      sql`${t.forma} = 'directo' and ${t.medio} = 'efectivo' and ${t.estado} = 'vigente' and ${t.depositoDeEfectivoId} is null`,
    ),
];

/** La anulación autorizada y la venta del recibo, cuando las hay. */
const indicesDeVenta = (t: T) => [
  index('cobros_autorizacion_de_anulacion_idx')
    .on(t.autorizacionDeAnulacionId)
    .where(sql`${t.autorizacionDeAnulacionId} is not null`),
  index('cobros_venta_idx')
    .on(t.ventaId)
    .where(sql`${t.ventaId} is not null`),
];

export const indicesDeCobro = (t: T) => [
  ...indicesDeDeposito(t),
  ...indicesDeVenta(t),
  index('cobros_cliente_fecha_idx').on(t.empresaId, t.clienteId, t.fecha),
  index('cobros_fecha_idx').on(t.empresaId, t.fecha),
  index('cobros_movimiento_idx')
    .on(t.movimientoId)
    .where(sql`${t.movimientoId} is not null`),
  index('cobros_movimiento_de_rechazo_idx')
    .on(t.movimientoDeRechazoId)
    .where(sql`${t.movimientoDeRechazoId} is not null`),
  index('cobros_grupo_de_pago_idx')
    .on(t.grupoDePagoId)
    .where(sql`${t.grupoDePagoId} is not null`),
  index('cobros_numeracion_idx')
    .on(t.numeracionId)
    .where(sql`${t.numeracionId} is not null`),
  index('cobros_prestacion_pactada_idx')
    .on(t.empresaId, t.fechaPactadaDePrestacion)
    .where(sql`${t.naturalezaDeAnticipo} = 'servicio'`),
];

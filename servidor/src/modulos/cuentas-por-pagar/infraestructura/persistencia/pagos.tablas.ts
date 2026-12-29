import { sql } from 'drizzle-orm';
import {
  boolean,
  char,
  date,
  foreignKey,
  integer,
  numeric,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { monedas } from '../../../core/monedas/infraestructura/persistencia/monedas.tablas.js';
import { movimientos } from '../../../bancos/infraestructura/persistencia/movimientos.tablas.js';
import { proveedores } from '../../../terceros/infraestructura/persistencia/proveedores.tablas.js';
import type { FormaDePago } from '../../dominio/pagos.js';
import { restriccionesDeEstadoYAnulacion } from './anulacion.restricciones.js';
import { esquemaCuentasPorPagar } from './esquema.tablas.js';
import { monedaConLlave, montoEnQuetzales, tipoDeCambio } from './moneda.columnas.js';
import { indicesDePago } from './pagos.indices.js';
import { restriccionesDeMonedaDelPago } from './pagos.restricciones-de-moneda.js';
import { restriccionesDePago } from './pagos.restricciones.js';
import { retirosDeEfectivo } from './retiros-de-efectivo.tablas.js';

/**
 * Un pago a un proveedor sobre uno o varios cargos de sus contraseñas vigentes: cheque, nota de débito, nota ya registrada que se liga o aplicación a la
 * cuenta de apertura. Su `id` es el documento de origen del movimiento en Bancos. No se borra: se anula (y sus líneas
 * quedan con `vigente = false`). Cuánto va a cada cargo está en `aplicaciones_de_pagos`; que la suma cuadre, y que
 * los cargos estén autorizados y tengan saldo, lo cuida el dominio con las filas bloqueadas.
 */
export const pagos = esquemaCuentasPorPagar.table(
  'pagos',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    /** El pago es del proveedor; cada línea dice su contraseña. */
    proveedorId: uuid().notNull(),
    /** Del correlativo `cuentas-por-pagar.pagos`. */
    numero: integer().notNull(),
    /** El año del número si la empresa reinicia sus correlativos cada año; 0 si no. */
    anioDeNumero: integer().notNull().default(0),
    forma: text().$type<FormaDePago>().notNull(),
    /** La del movimiento (un cheque posfechado lleva la suya), la de la aplicación o la de inicio con carga abierta. */
    fecha: date().notNull(),
    /** En la moneda de los cargos que paga (la deuda). */
    monto: numeric({ precision: 14, scale: 2 }).notNull(),
    /** La de la cuenta bancaria de la que sale; en la cuenta de apertura, la de los cargos. */
    moneda: monedaConLlave(),
    monedaDeLosCargos: char({ length: 3 })
      .notNull()
      .default('GTQ')
      .references(() => monedas.codigo),
    /** El de la liquidación, aplicado a todo el pago. */
    tipoDeCambio: tipoDeCambio(),
    /** La referencia del Banguat de la fecha, para mostrar lo acordado contra lo oficial. */
    tipoDeReferencia: numeric({ precision: 16, scale: 8 }),
    montoEnQuetzales: montoEnQuetzales(),
    /** El cheque o la nota de Bancos; nulo en la cuenta de apertura y en efectivo (el movimiento es del retiro). */
    movimientoId: uuid(),
    /** El retiro del que sale el efectivo; solo en la forma efectivo, y obligatorio en ella. */
    retiroId: uuid(),
    /** Quien recibió el efectivo por el proveedor (el que firma); solo en efectivo, opcional. */
    recibidoPor: text(),
    /** Solo en efectivo: por qué se usó la excepción de bancarización. */
    motivoSinBancarizar: text(),
    /** En nota ligada, cuenta de apertura y efectivo (el recibo del proveedor); en cheque y nota de débito la referencia va a Bancos. */
    referencia: text(),
    /**
     * Solo en la cuenta de apertura y solo informativa: el cheque posfechado de Bancos que podría estar pagando lo
     * mismo (aviso de «movimiento por cambiar»); no mueve saldos.
     */
    chequeDeAperturaReferidoId: uuid(),
    /** Solo en la cuenta de apertura, obligatorio. */
    motivo: text(),
    /** Solo en la cuenta de apertura: si la carga inicial estaba cerrada al registrarlo. */
    conCargaCerrada: boolean(),
    observaciones: text(),
    /** Solo en la compensación: si la respalda una escritura pública (reporte de bancarización). */
    conEscritura: boolean(),
    /** Solo en efectivo sin retiro: el efectivo salió del dinero guardado de las ventas (CXC-DG-G). */
    delDineroGuardado: boolean().notNull().default(false),
    /** Con qué se reenvía el mismo pago sin duplicarlo, y la huella de su contenido. */
    claveDeIdempotencia: uuid(),
    hashDelContenido: text(),
    estado: text().$type<'vigente' | 'anulado'>().notNull().default('vigente'),
    /** Fecha contable de la anulación (CP5): la del inverso en Bancos, la del registro si «nunca existió» o la del día. */
    fechaDeAnulacion: date(),
    anuladoEn: timestamp({ withTimezone: true }),
    anuladoPor: uuid(),
    motivoDeAnulacion: text(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    foreignKey({ name: 'pagos_proveedor_fk', columns: [t.proveedorId], foreignColumns: [proveedores.id] }),
    foreignKey({
      name: 'pagos_retiro_fk',
      columns: [t.retiroId, t.empresaId],
      foreignColumns: [retirosDeEfectivo.id, retirosDeEfectivo.empresaId],
    }),
    foreignKey({ name: 'pagos_movimiento_fk', columns: [t.movimientoId], foreignColumns: [movimientos.id] }),
    foreignKey({
      name: 'pagos_cheque_de_apertura_referido_fk',
      columns: [t.chequeDeAperturaReferidoId],
      foreignColumns: [movimientos.id],
    }),
    ...restriccionesDePago(t),
    ...restriccionesDeMonedaDelPago(t),
    ...restriccionesDeEstadoYAnulacion('pagos', t),
    unique('pagos_numero_unico').on(t.empresaId, t.anioDeNumero, t.numero),
    unique('pagos_id_empresa_unico').on(t.id, t.empresaId),
    unique('pagos_id_proveedor_unico').on(t.id, t.empresaId, t.proveedorId),
    uniqueIndex('pagos_movimiento_creado_unico')
      .on(t.movimientoId)
      .where(sql`${t.forma} in ('cheque', 'nota_de_debito', 'tarjeta')`),
    ...indicesDePago(t),
    politicaPorEmpresa(),
  ],
);

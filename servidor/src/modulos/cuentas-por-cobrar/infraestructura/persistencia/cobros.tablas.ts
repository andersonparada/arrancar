import { check } from 'drizzle-orm/pg-core';
import { checkDeDevueltoCon } from './compartido.js';
import type { MedioDeRegreso } from '../../dominio/devolucion-de-venta-directa.js';
import { sql } from 'drizzle-orm';
import { date, integer, numeric, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import {
  autoria,
  deLaTransaccion,
  idPrimario,
  marcasDeTiempo,
  politicaPorEmpresa,
} from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import {
  indicesDeCobro,
  llavesDeBancos,
  llavesDeCaja,
  llavesDeCobro,
  llavesDeDeposito,
  llavesDeVenta,
  unicosDeCobro,
} from './cobros.llaves.js';
import {
  restriccionesDeAnticipo,
  restriccionesDeCaja,
  restriccionesDeEstado,
  restriccionesDeForma,
  restriccionesDeNumeracion,
  restriccionesDeReferencia,
  type ClaseDeRecibo,
  type EstadoDeCobro,
  type FormaDeCobro,
  type MedioDeCobro,
  type NaturalezaDeAnticipo,
} from './cobros.restricciones.js';
import { columnasDeMoneda } from './compartido.js';
import { esquemaCuentasPorCobrar } from './esquema.tablas.js';

/**
 * Un cobro (§6.3 de cartera, con §12, §24.8-E/F/L y §25.3): el dinero que un cliente entrega, con su recibo numerado.
 * Entra por un depósito o una nota de Bancos, por la caja (un movimiento o el pago de una venta), directo (sin caja
 * ni banco) o sin dinero (retenciones, saldo inicial, cuenta de apertura). Las aplicaciones a los cargos van aparte.
 * Nunca se borra. La llave hacia la caja va en una sola dirección: de aquí hacia el movimiento o el pago. Las
 * restricciones viven en `cobros.restricciones.ts` y las llaves y únicos en `cobros.llaves.ts`.
 */
export const cobros = esquemaCuentasPorCobrar.table(
  'cobros',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    cuentaId: uuid().notNull().default(deLaTransaccion.cuenta()),
    clienteId: uuid().notNull(),
    claseDeRecibo: text().$type<ClaseDeRecibo>().notNull(),
    numeracionId: uuid(),
    documentoDeRecibo: text().generatedAlwaysAs(
      sql`case clase_de_recibo when 'cobro' then 'recibo_de_cobro' else 'recibo_de_pago' end`,
    ),
    numero: integer().notNull(),
    anioDeNumero: integer().notNull(),
    numeroImpreso: text(),
    forma: text().$type<FormaDeCobro>().notNull(),
    medio: text().$type<MedioDeCobro>(),
    fecha: date().notNull(),
    monto: numeric({ precision: 14, scale: 2 }).notNull(),
    movimientoId: uuid(),
    referencia: text(),
    bancoDelCheque: text(),
    /** Solo tarjeta: la comisión de la adquirente, informativa. */
    comision: numeric({ precision: 14, scale: 2 }),
    motivo: text(),
    ...columnasDeMoneda(),
    estado: text().$type<EstadoDeCobro>().notNull().default('vigente'),
    /** De un recibo directo anulado con su venta: con qué se regresó; nulo: volvió como entró. */
    devueltoCon: text().$type<MedioDeRegreso>(),
    fechaDeAnulacion: date(),
    anuladoEn: timestamp({ withTimezone: true }),
    anuladoPor: uuid(),
    motivoDeAnulacion: text(),
    /** La segunda persona que autorizó anular el recibo; queda en todos los del mismo pago. */
    autorizacionDeAnulacionId: uuid(),
    rechazadoEn: timestamp({ withTimezone: true }),
    rechazadoPor: uuid(),
    motivoDeRechazo: text(),
    fechaDeRechazo: date(),
    movimientoDeRechazoId: uuid(),
    /** Los recibos de un mismo pago de dos clases (uno por recibo). */
    grupoDePagoId: uuid(),
    /** La deuda de la clase del recibo antes y después de él, como foto (se imprime en el recibo). */
    saldoAnterior: numeric({ precision: 14, scale: 2 }),
    saldoNuevo: numeric({ precision: 14, scale: 2 }),
    cajaId: uuid(),
    movimientoDeCajaId: uuid(),
    tipoDeMovimientoDeCaja: text(),
    pagoDeVentaId: uuid(),
    /** La venta de la que nació el recibo (su pago inicial o su anticipo), en la caja o en la venta directa. */
    ventaId: uuid(),
    /** El depósito de efectivo que lo ligó; nulo mientras está pendiente de depositar (§24.8-E). */
    depositoDeEfectivoId: uuid(),
    /** Como se entregó el recibo: la base los copia al registrarlo, para que la reimpresión no cambie. */
    nombreDelCliente: text(),
    recibidoPor: text(),
    /**
     * La reserva de intereses por mora con la que salió el recibo (0: sin reserva) y su frase. Nulos en los anteriores a
     * guardarla. Solo se fijan al registrar el cobro (disparador).
     */
    reservaDeIntereses: numeric({ precision: 14, scale: 2 }),
    textoDeReserva: text(),
    naturalezaDeAnticipo: text().$type<NaturalezaDeAnticipo>(),
    referenciaDeContrato: text(),
    fechaPactadaDePrestacion: date(),
    autorizacionFelDeAnticipo: uuid(),
    serieDeAnticipo: text(),
    numeroDeAnticipo: text(),
    /** Solo los registrados desde «Cobrar»; no cambian. */
    claveDeIdempotencia: uuid(),
    hashDelContenido: text(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    ...llavesDeCobro(t),
    ...llavesDeCaja(t),
    ...llavesDeVenta(t),
    ...llavesDeBancos(t),
    ...llavesDeDeposito(t),
    ...unicosDeCobro(t),
    ...indicesDeCobro(t),
    ...restriccionesDeForma(t),
    ...restriccionesDeReferencia(t),
    ...restriccionesDeNumeracion(t),
    ...restriccionesDeEstado(t),
    checkDeDevueltoCon('cobros_devuelto_con', t.devueltoCon),
    check(
      'cobros_devuelto_con_solo_del_directo',
      sql`${t.devueltoCon} is null or (${t.forma} = 'directo' and ${t.estado} = 'anulado')`,
    ),
    ...restriccionesDeCaja(t),
    ...restriccionesDeAnticipo(t),
    check('cobros_reserva_de_intereses', sql`${t.textoDeReserva} is null or coalesce(${t.reservaDeIntereses}, 0) > 0`),
    politicaPorEmpresa(),
  ],
);

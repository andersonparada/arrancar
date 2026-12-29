import { sql } from 'drizzle-orm';
import { check } from 'drizzle-orm/pg-core';
import { largoOpcional, lista, restriccionesDeAnulacion, soloQuetzales, type Cols } from './compartido.js';

export const FORMAS_DE_COBRO = [
  'deposito',
  'nota_ligada',
  'solo_retenciones',
  'cuenta_de_apertura',
  'saldo_inicial',
  'tarjeta',
  'caja',
  'directo',
  'compensacion',
] as const;
export const MEDIOS_DE_COBRO = ['efectivo', 'cheque', 'transferencia', 'tarjeta'] as const;
export const CLASES_DE_RECIBO = ['cobro', 'pago_de_control'] as const;
export const ESTADOS_DE_COBRO = ['vigente', 'anulado', 'rechazado'] as const;
export const NATURALEZAS_DE_ANTICIPO = ['bien', 'servicio'] as const;
export type FormaDeCobro = (typeof FORMAS_DE_COBRO)[number];
export type MedioDeCobro = (typeof MEDIOS_DE_COBRO)[number];
export type { ClaseDeRecibo } from '../../dominio/cobros/clases-de-recibo.js';
export type EstadoDeCobro = (typeof ESTADOS_DE_COBRO)[number];
export type NaturalezaDeAnticipo = (typeof NATURALEZAS_DE_ANTICIPO)[number];

/** Las columnas de `cobros` que usan sus restricciones (la tabla las pasa desde su callback). */
export type ColumnasDeCobro = Cols<
  | 'id'
  | 'empresaId'
  | 'cuentaId'
  | 'clienteId'
  | 'claseDeRecibo'
  | 'numeracionId'
  | 'documentoDeRecibo'
  | 'numero'
  | 'anioDeNumero'
  | 'numeroImpreso'
  | 'forma'
  | 'medio'
  | 'fecha'
  | 'monto'
  | 'movimientoId'
  | 'referencia'
  | 'bancoDelCheque'
  | 'comision'
  | 'motivo'
  | 'moneda'
  | 'tipoDeCambio'
  | 'estado'
  | 'fechaDeAnulacion'
  | 'anuladoEn'
  | 'anuladoPor'
  | 'motivoDeAnulacion'
  | 'autorizacionDeAnulacionId'
  | 'rechazadoEn'
  | 'rechazadoPor'
  | 'motivoDeRechazo'
  | 'fechaDeRechazo'
  | 'movimientoDeRechazoId'
  | 'grupoDePagoId'
  | 'cajaId'
  | 'movimientoDeCajaId'
  | 'tipoDeMovimientoDeCaja'
  | 'pagoDeVentaId'
  | 'ventaId'
  | 'depositoDeEfectivoId'
  | 'naturalezaDeAnticipo'
  | 'referenciaDeContrato'
  | 'fechaPactadaDePrestacion'
  | 'autorizacionFelDeAnticipo'
  | 'serieDeAnticipo'
  | 'numeroDeAnticipo'
  | 'claveDeIdempotencia'
  | 'hashDelContenido'
>;
type T = ColumnasDeCobro;

/** Cómo se recibió el dinero: la forma, el medio y lo que cada una exige (§6.3, §24.10-E). */
export const restriccionesDeForma = (t: T) => [
  check('cobros_forma_valida', sql`${t.forma} in (${lista(FORMAS_DE_COBRO)})`),
  check('cobros_clase_de_recibo_valida', sql`${t.claseDeRecibo} in (${lista(CLASES_DE_RECIBO)})`),
  check('cobros_medio_valido', sql`${t.medio} is null or ${t.medio} in (${lista(MEDIOS_DE_COBRO)})`),
  check(
    'cobros_medio_obligatorio',
    sql`${t.forma} not in ('deposito', 'nota_ligada', 'caja', 'directo') or ${t.medio} is not null`,
  ),
  check('cobros_monto_segun_forma', sql`${t.monto} >= 0 and (${t.forma} = 'solo_retenciones') = (${t.monto} = 0)`),
  check(
    'cobros_movimiento_de_banco_segun_forma',
    sql`(${t.forma} in ('deposito', 'nota_ligada', 'tarjeta')) = (${t.movimientoId} is not null)`,
  ),
];

/** Referencia, cheque, comisión, motivo y largos de lo que escribe quien cobra. */
export const restriccionesDeReferencia = (t: T) => [
  check(
    'cobros_referencia_en_directo',
    sql`${t.forma} <> 'directo' or ${t.medio} = 'efectivo' or ${t.referencia} is not null`,
  ),
  check(
    'cobros_cheque_con_numero_y_banco',
    sql`${t.forma} not in ('caja', 'directo') or ${t.medio} is distinct from 'cheque' or num_nonnulls(${t.referencia}, ${t.bancoDelCheque}) = 2`,
  ),
  check(
    'cobros_comision_solo_en_tarjeta',
    sql`${t.comision} is null or (${t.forma} = 'tarjeta' and ${t.comision} >= 0)`,
  ),
  check('cobros_motivo_en_apertura', sql`${t.forma} <> 'cuenta_de_apertura' or ${t.motivo} is not null`),
  check('cobros_clave_con_huella', sql`(${t.claveDeIdempotencia} is null) = (${t.hashDelContenido} is null)`),
  largoOpcional('cobros_motivo_largo', t.motivo, 300),
  largoOpcional('cobros_referencia_larga', t.referencia, 100),
  largoOpcional('cobros_banco_del_cheque_largo', t.bancoDelCheque, 60),
  soloQuetzales('cobros_solo_quetzales', t),
];

/** El recibo y su número impreso atado al número (§25.3, `seguridad` H12). */
export const restriccionesDeNumeracion = (t: T) => [
  check('cobros_numero_positivo', sql`${t.numero} > 0 and ${t.anioDeNumero} >= 0`),
  check(
    'cobros_numeracion_segun_forma',
    sql`(${t.forma} in ('saldo_inicial', 'cuenta_de_apertura', 'compensacion')) = (${t.numeracionId} is null)`,
  ),
  check('cobros_numero_impreso_con_numeracion', sql`(${t.numeracionId} is null) = (${t.numeroImpreso} is null)`),
  check(
    'cobros_numero_impreso_formato',
    sql`${t.numeroImpreso} is null or ${t.numeroImpreso} ~ '^[A-Z0-9]{2,6}-([0-9]{4}-)?[0-9]{6,}$'`,
  ),
  check(
    'cobros_numero_impreso_es_el_numero',
    sql`${t.numeroImpreso} is null or ${t.numeroImpreso} ~ ('-0*' || ${t.numero}::text || '$')`,
  ),
  check(
    'cobros_numero_impreso_con_el_anio',
    sql`${t.numeroImpreso} is null or ${t.anioDeNumero} = 0 or ${t.numeroImpreso} like '%-' || ${t.anioDeNumero} || '-%'`,
  ),
];

/** Vigente, anulado o rechazado (solo un cheque), con lo que cada estado deja escrito. */
export const restriccionesDeEstado = (t: T) => [
  check('cobros_estado_valido', sql`${t.estado} in (${lista(ESTADOS_DE_COBRO)})`),
  check('cobros_fecha_de_anulacion_coherente', sql`(${t.estado} = 'anulado') = (${t.fechaDeAnulacion} is not null)`),
  check(
    'cobros_rechazo_completo',
    sql`(${t.estado} = 'rechazado') = (num_nonnulls(${t.rechazadoEn}, ${t.rechazadoPor}, ${t.motivoDeRechazo}, ${t.fechaDeRechazo}) = 4)`,
  ),
  check('cobros_rechazo_solo_de_cheques', sql`${t.estado} <> 'rechazado' or ${t.medio} = 'cheque'`),
  check(
    'cobros_movimiento_de_rechazo',
    // Lo depositado siempre deja su débito; un cheque de caja o directo lo deja solo si el banco lo debitó (§8.5).
    sql`case when ${t.movimientoId} is not null then (${t.movimientoDeRechazoId} is not null) = (${t.estado} = 'rechazado') else ${t.movimientoDeRechazoId} is null or (${t.estado} = 'rechazado' and ${t.forma} in ('caja', 'directo')) end`,
  ),
  largoOpcional('cobros_motivo_de_rechazo_largo', t.motivoDeRechazo, 300),
  ...restriccionesDeAnulacion('cobros', t, 'anulado'),
  check('cobros_autorizacion_solo_al_anular', sql`${t.autorizacionDeAnulacionId} is null or ${t.estado} = 'anulado'`),
];

/** Lo que apunta a la caja: una sola dirección, de `cobros` hacia el movimiento o el pago (§24.8-L). */
export const restriccionesDeCaja = (t: T) => [
  check(
    'cobros_deposito_solo_de_efectivo_directo',
    sql`${t.depositoDeEfectivoId} is null or (${t.forma} = 'directo' and ${t.medio} = 'efectivo')`,
  ),
  check('cobros_caja_segun_forma', sql`(${t.forma} = 'caja') = (${t.cajaId} is not null)`),
  check(
    'cobros_tipo_de_movimiento_de_caja',
    sql`${t.tipoDeMovimientoDeCaja} is null or ${t.tipoDeMovimientoDeCaja} = 'abono_de_cartera'`,
  ),
  check(
    'cobros_movimiento_de_caja_con_tipo',
    sql`(${t.movimientoDeCajaId} is null) = (${t.tipoDeMovimientoDeCaja} is null)`,
  ),
  check('cobros_venta_con_pago', sql`${t.pagoDeVentaId} is null or ${t.ventaId} is not null`),
  check('cobros_venta_segun_forma', sql`${t.ventaId} is null or ${t.forma} in ('caja', 'directo')`),
  check(
    'cobros_una_referencia_de_caja',
    sql`case when ${t.forma} = 'caja' then num_nonnulls(${t.movimientoDeCajaId}, ${t.pagoDeVentaId}) = 1 else num_nonnulls(${t.movimientoDeCajaId}, ${t.pagoDeVentaId}) = 0 end`,
  ),
];

/** El anticipo: su naturaleza, el contrato, la fecha pactada y el DTE por su autorización, serie y número (§24.10-F). */
export const restriccionesDeAnticipo = (t: T) => [
  check(
    'cobros_naturaleza_de_anticipo_valida',
    sql`${t.naturalezaDeAnticipo} is null or ${t.naturalezaDeAnticipo} in (${lista(NATURALEZAS_DE_ANTICIPO)})`,
  ),
  check(
    'cobros_dte_de_anticipo_completo',
    sql`num_nulls(${t.autorizacionFelDeAnticipo}, ${t.serieDeAnticipo}, ${t.numeroDeAnticipo}) in (0, 3)`,
  ),
  check(
    'cobros_dte_de_anticipo_solo_de_servicio',
    sql`${t.autorizacionFelDeAnticipo} is null or ${t.naturalezaDeAnticipo} = 'servicio'`,
  ),
  check(
    'cobros_fecha_pactada_en_servicio',
    sql`${t.naturalezaDeAnticipo} is distinct from 'servicio' or ${t.fechaPactadaDePrestacion} is not null`,
  ),
  largoOpcional('cobros_referencia_de_contrato_larga', t.referenciaDeContrato, 100),
  largoOpcional('cobros_serie_de_anticipo_larga', t.serieDeAnticipo, 30),
  largoOpcional('cobros_numero_de_anticipo_largo', t.numeroDeAnticipo, 30),
];

import { sql } from 'drizzle-orm';
import { check, foreignKey, index, unique, uniqueIndex } from 'drizzle-orm/pg-core';
import { autorizacionesDeCaja } from './autorizaciones-de-caja.tablas.js';
import { mediosDePago } from './catalogos-de-caja.tablas.js';
import { certificacionesFel } from './certificaciones-fel.tablas.js';
import { largo, largoOpcional, restriccionesDeAnulacion, type Cols } from './compartido.js';
import { turnos } from './turnos.tablas.js';
import { ventas } from './ventas.tablas.js';

export type ColumnasDeDevolucionDeVenta = Cols<
  | 'id'
  | 'empresaId'
  | 'ventaId'
  | 'cajaId'
  | 'turnoId'
  | 'numero'
  | 'anioDeNumero'
  | 'fecha'
  | 'clase'
  | 'claveDeIdempotencia'
  | 'total'
  | 'aLaDeuda'
  | 'entregado'
  | 'aFavor'
  | 'medioId'
  | 'referencia'
  | 'recibidoPor'
  | 'motivo'
  | 'certificacionId'
  | 'porRegularizar'
  | 'saldoHeredado'
  | 'origenDeCertificacion'
  | 'autorizacionId'
  | 'autorizacionDeAnulacionId'
  | 'estado'
  | 'fechaDeAnulacion'
  | 'anuladoEn'
  | 'anuladoPor'
  | 'motivoDeAnulacion'
>;
type T = ColumnasDeDevolucionDeVenta;

export const llavesDeDevolucionDeVenta = (t: T) => [...llavesDeCaja(t), ...llavesDeRespaldo(t)];

const llavesDeCaja = (t: T) => [
  foreignKey({
    name: 'devoluciones_de_venta_venta_fk',
    columns: [t.ventaId, t.cajaId, t.empresaId],
    foreignColumns: [ventas.id, ventas.cajaId, ventas.empresaId],
  }),
  foreignKey({
    name: 'devoluciones_de_venta_turno_fk',
    columns: [t.turnoId, t.cajaId, t.empresaId],
    foreignColumns: [turnos.id, turnos.cajaId, turnos.empresaId],
  }),
  foreignKey({
    name: 'devoluciones_de_venta_medio_fk',
    columns: [t.medioId, t.empresaId],
    foreignColumns: [mediosDePago.id, mediosDePago.empresaId],
  }),
];

const llavesDeRespaldo = (t: T) => [
  foreignKey({
    name: 'devoluciones_de_venta_certificacion_fk',
    columns: [t.certificacionId, t.empresaId, t.origenDeCertificacion],
    foreignColumns: [certificacionesFel.id, certificacionesFel.empresaId, certificacionesFel.origen],
  }),
  foreignKey({
    name: 'devoluciones_de_venta_autorizacion_fk',
    columns: [t.autorizacionId, t.empresaId],
    foreignColumns: [autorizacionesDeCaja.id, autorizacionesDeCaja.empresaId],
  }),
  foreignKey({
    name: 'devoluciones_de_venta_autorizacion_de_anulacion_fk',
    columns: [t.autorizacionDeAnulacionId, t.empresaId],
    foreignColumns: [autorizacionesDeCaja.id, autorizacionesDeCaja.empresaId],
  }),
];

export const indicesDeDevolucionDeVenta = (t: T) => [
  unique('devoluciones_de_venta_id_empresa_unico').on(t.id, t.empresaId),
  unique('devoluciones_de_venta_id_venta_unico').on(t.id, t.ventaId, t.cajaId, t.empresaId),
  unique('devoluciones_de_venta_numero_unico').on(t.empresaId, t.anioDeNumero, t.numero),
  unique('devoluciones_de_venta_idempotencia_unica').on(t.empresaId, t.claveDeIdempotencia),
  uniqueIndex('devoluciones_de_venta_certificacion_unica')
    .on(t.certificacionId)
    .where(sql`${t.certificacionId} is not null`),
  index('devoluciones_de_venta_venta_idx').on(t.ventaId),
  index('devoluciones_de_venta_fecha_idx').on(t.empresaId, t.fecha),
  index('devoluciones_de_venta_turno_idx')
    .on(t.turnoId)
    .where(sql`${t.turnoId} is not null`),
  index('devoluciones_de_venta_medio_idx')
    .on(t.medioId)
    .where(sql`${t.medioId} is not null`),
  index('devoluciones_de_venta_autorizacion_idx')
    .on(t.autorizacionId)
    .where(sql`${t.autorizacionId} is not null`),
  index('devoluciones_de_venta_autorizacion_de_anulacion_idx')
    .on(t.autorizacionDeAnulacionId)
    .where(sql`${t.autorizacionDeAnulacionId} is not null`),
];

export const restriccionesDeDevolucionDeVenta = (t: T) => [...checksDeImportes(t), ...checksDeEstado(t)];

const checksDeImportes = (t: T) => [
  check('devoluciones_de_venta_clase_valida', sql`${t.clase} in ('formal', 'control')`),
  check('devoluciones_de_venta_total_positivo', sql`${t.total} > 0`),
  check(
    'devoluciones_de_venta_saldo_heredado_dentro_del_favor',
    sql`${t.saldoHeredado} >= 0 and ${t.saldoHeredado} <= ${t.aFavor}`,
  ),
  check(
    'devoluciones_de_venta_reparto',
    sql`${t.aLaDeuda} >= 0 and ${t.entregado} >= 0 and ${t.aFavor} >= 0 and ${t.total} = ${t.aLaDeuda} + ${t.entregado} + ${t.aFavor}`,
  ),
  /** Sin nota solo queda la que espera la anulación extemporánea: el libro y el IVA no bajan (§8.5). */
  check(
    'devoluciones_de_venta_formal_con_nota',
    sql`(${t.clase} = 'formal' and not ${t.porRegularizar}) = (${t.certificacionId} is not null)`,
  ),
  check('devoluciones_de_venta_por_regularizar_solo_formal', sql`not ${t.porRegularizar} or ${t.clase} = 'formal'`),
  check(
    'devoluciones_de_venta_entrega_con_datos',
    sql`${t.entregado} = 0 or (${t.medioId} is not null and ${t.recibidoPor} is not null)`,
  ),
];

const checksDeEstado = (t: T) => [
  check('devoluciones_de_venta_estado_valido', sql`${t.estado} in ('vigente', 'anulada')`),
  check(
    'devoluciones_de_venta_fecha_de_anulacion',
    sql`(${t.estado} = 'anulada') = (${t.fechaDeAnulacion} is not null)`,
  ),
  largo('devoluciones_de_venta_motivo_largo', t.motivo, 300),
  largoOpcional('devoluciones_de_venta_referencia_larga', t.referencia, 60),
  largoOpcional('devoluciones_de_venta_recibido_por_largo', t.recibidoPor, 150),
  ...restriccionesDeAnulacion('devoluciones_de_venta', t),
];

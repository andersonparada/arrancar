import { sql } from 'drizzle-orm';
import { check, foreignKey, index, uniqueIndex, type AnyPgColumn } from 'drizzle-orm/pg-core';
import { clientes } from '../../../terceros/infraestructura/persistencia/clientes.tablas.js';
import { ORIGENES_DE_RETENCION, REGLAS_DE_RETENCION } from '../../dominio/retenciones/reglas-de-retencion.js';
import { constanciasRecibidas } from './constancias-recibidas.tablas.js';
import { documentos } from './documentos.tablas.js';

const lista = (valores: readonly string[]) => sql.raw(valores.map((valor) => `'${valor}'`).join(', '));

/** Las columnas de `retenciones_recibidas` que usan las restricciones (la tabla las pasa desde su callback). */
export type ColumnasDeRetencion = Record<
  | 'id'
  | 'empresaId'
  | 'cuentaId'
  | 'documentoId'
  | 'clienteId'
  | 'constanciaId'
  | 'regla'
  | 'impuesto'
  | 'origen'
  | 'referenciaDeSaldoInicial'
  | 'fechaDeSaldoInicial'
  | 'base'
  | 'porcentaje'
  | 'montoPropuesto'
  | 'monto'
  | 'montoAntesDeNotas'
  | 'motivoDelAjuste'
  | 'periodoDeAplicacion'
  | 'descontadaEn'
  | 'cobroId'
  | 'estado'
  | 'anuladoEn'
  | 'anuladoPor'
  | 'motivoDeAnulacion',
  AnyPgColumn
>;

type T = ColumnasDeRetencion;

/** Valores permitidos y coherencia entre la regla, el impuesto y el origen. */
export const restriccionesDeValores = (t: T) => [
  check('retenciones_recibidas_regla_valida', sql`${t.regla} in (${lista(REGLAS_DE_RETENCION)})`),
  check('retenciones_recibidas_origen_valido', sql`${t.origen} in (${lista(ORIGENES_DE_RETENCION)})`),
  check('retenciones_recibidas_impuesto_valido', sql`${t.impuesto} in ('iva', 'isr')`),
  check('retenciones_recibidas_impuesto_de_la_regla', sql`${t.impuesto} = split_part(${t.regla}, '_', 1)`),
  check(
    'retenciones_recibidas_tarjeta_de_liquidacion',
    sql`(${t.origen} = 'liquidacion_de_tarjeta') = (${t.regla} = 'iva_tarjeta')`,
  ),
  check(
    'retenciones_recibidas_documento_o_cartera',
    sql`${t.documentoId} is not null or ${t.origen} in ('saldo_inicial', 'liquidacion_de_tarjeta')`,
  ),
  check(
    'retenciones_recibidas_referencia_de_saldo_inicial',
    sql`(${t.origen} = 'saldo_inicial') = (${t.referenciaDeSaldoInicial} is not null)
      and (${t.referenciaDeSaldoInicial} is null or char_length(btrim(${t.referenciaDeSaldoInicial})) between 1 and 60)`,
  ),
  check('retenciones_recibidas_periodo_primer_dia', sql`extract(day from ${t.periodoDeAplicacion}) = 1`),
  check('retenciones_recibidas_descontada_con_cobro', sql`(${t.descontadaEn} is null) = (${t.cobroId} is null)`),
];

/** La fecha del documento de saldo inicial: solo ellas la llevan y nunca cuentan antes de su mes. */
export const restriccionesDeSaldoInicial = (t: T) => [
  check(
    'retenciones_recibidas_fecha_de_saldo_inicial',
    sql`(${t.origen} = 'saldo_inicial') = (${t.fechaDeSaldoInicial} is not null)`,
  ),
  check(
    'retenciones_recibidas_saldo_inicial_no_antes',
    sql`${t.fechaDeSaldoInicial} is null or ${t.periodoDeAplicacion} >= date_trunc('month', ${t.fechaDeSaldoInicial}::timestamp)::date`,
  ),
];

/** Rangos de los montos y reglas del ajuste (como compras: el monto cambia solo con motivo). */
export const restriccionesDeMontos = (t: T) => [
  check('retenciones_recibidas_base_positiva', sql`${t.base} > 0`),
  check('retenciones_recibidas_porcentaje_rango', sql`${t.porcentaje} is null or ${t.porcentaje} between 0 and 100`),
  check('retenciones_recibidas_monto_propuesto_no_negativo', sql`${t.montoPropuesto} >= 0`),
  check('retenciones_recibidas_monto_rango', sql`${t.monto} between 0 and ${t.base}`),
  check('retenciones_recibidas_monto_antes_de_notas_rango', sql`${t.montoAntesDeNotas} between 0 and ${t.base}`),
  check(
    'retenciones_recibidas_motivo_del_ajuste',
    sql`${t.monto} = ${t.montoPropuesto} or ${t.motivoDelAjuste} is not null`,
  ),
  check(
    'retenciones_recibidas_motivo_largo',
    sql`${t.motivoDelAjuste} is null or char_length(btrim(${t.motivoDelAjuste})) between 1 and 300`,
  ),
];

/** El estado y la anulación completa. */
export const restriccionesDeAnulacion = (t: T) => [
  check('retenciones_recibidas_estado_valido', sql`${t.estado} in ('vigente', 'anulada')`),
  check(
    'retenciones_recibidas_anulacion_completa',
    sql`(${t.estado} = 'anulada' and ${t.anuladoEn} is not null and ${t.anuladoPor} is not null and ${t.motivoDeAnulacion} is not null)
      or (${t.estado} = 'vigente' and ${t.anuladoEn} is null and ${t.anuladoPor} is null and ${t.motivoDeAnulacion} is null)`,
  ),
  check(
    'retenciones_recibidas_motivo_de_anulacion_largo',
    sql`${t.motivoDeAnulacion} is null or char_length(btrim(${t.motivoDeAnulacion})) between 1 and 300`,
  ),
];

/** Llaves compuestas con la empresa (o la cuenta) para no cruzar datos entre ellas. */
export const llavesDeRetencion = (t: T) => [
  foreignKey({
    name: 'retenciones_recibidas_documento_fk',
    columns: [t.documentoId, t.empresaId],
    foreignColumns: [documentos.id, documentos.empresaId],
  }).onDelete('cascade'),
  foreignKey({
    name: 'retenciones_recibidas_cliente_fk',
    columns: [t.clienteId, t.cuentaId],
    foreignColumns: [clientes.id, clientes.cuentaId],
  }),
  foreignKey({
    name: 'retenciones_recibidas_constancia_fk',
    columns: [t.constanciaId, t.empresaId],
    foreignColumns: [constanciasRecibidas.id, constanciasRecibidas.empresaId],
  }),
];

/** Únicos e índices: una retención vigente por documento y regla, y los de los reportes. */
export const indicesDeRetencion = (t: T) => [
  uniqueIndex('retenciones_recibidas_documento_regla_unico')
    .on(t.documentoId, t.regla)
    .where(sql`${t.estado} = 'vigente'`),
  index('retenciones_recibidas_documento_idx').on(t.documentoId, t.empresaId),
  index('retenciones_recibidas_cliente_idx').on(t.empresaId, t.clienteId),
  index('retenciones_recibidas_constancia_idx')
    .on(t.constanciaId, t.empresaId)
    .where(sql`${t.constanciaId} is not null`),
  index('retenciones_recibidas_periodo_idx')
    .on(t.empresaId, t.periodoDeAplicacion)
    .where(sql`${t.estado} = 'vigente'`),
  index('retenciones_descontadas_sin_constancia_idx')
    .on(t.empresaId, t.clienteId, t.descontadaEn)
    .where(sql`${t.estado} = 'vigente' and ${t.constanciaId} is null and ${t.descontadaEn} is not null`),
];

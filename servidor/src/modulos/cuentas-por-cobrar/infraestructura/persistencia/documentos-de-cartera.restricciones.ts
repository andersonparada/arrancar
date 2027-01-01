import { sql } from 'drizzle-orm';
import { check, foreignKey, index, unique, uniqueIndex, type ForeignKeyBuilder } from 'drizzle-orm/pg-core';
import { documentos as documentosDelLibro } from '../../../libro-de-ventas/infraestructura/persistencia/documentos.tablas.js';
import { clientes } from '../../../terceros/infraestructura/persistencia/clientes.tablas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { llaveDeLoDevuelto, restriccionesDeLoDevuelto, unicoDeLoDevuelto } from './lo-devuelto.restricciones.js';
import { largoOpcional, lista, restriccionesDeAnulacion, soloQuetzales, type Cols } from './compartido.js';
import { ventas } from './ventas.tablas.js';
import { llaveDeLaRebaja, restriccionDeLaRebaja, unicoDeLaRebaja } from './rebaja-interna.restricciones.js';

export const ORIGENES_DE_DOCUMENTO = [
  'libro_de_ventas',
  'saldo_inicial',
  'venta_de_control',
  'sin_auxiliar',
  'cheque_rechazado',
  'devolucion_de_venta',
] as const;
export const CLASES_DE_DOCUMENTO = ['cargo', 'abono'] as const;
export const TIPOS_DE_SALDO_INICIAL = [
  'factura',
  'factura_cambiaria',
  'nota_de_debito',
  'nota_de_credito',
  'nota_de_abono',
  'otro_cargo',
] as const;
export const ESTADOS_DE_DOCUMENTO = ['vigente', 'anulado', 'sustituido'] as const;
export type OrigenDeDocumento = (typeof ORIGENES_DE_DOCUMENTO)[number];
export type ClaseDeDocumento = (typeof CLASES_DE_DOCUMENTO)[number];
export type EstadoDeDocumento = (typeof ESTADOS_DE_DOCUMENTO)[number];

/** Las columnas de `documentos` que usan sus restricciones (la tabla las pasa desde su callback). */
export type ColumnasDeDocumento = Cols<
  | 'id'
  | 'empresaId'
  | 'cuentaId'
  | 'origen'
  | 'documentoId'
  | 'destino'
  | 'ventaId'
  | 'devolucionDeSaldoId'
  | 'devolucionDeVentaId'
  | 'clase'
  | 'tipo'
  | 'clienteId'
  | 'serie'
  | 'numero'
  | 'documentoAfectadoId'
  | 'fechaEmision'
  | 'ingresadoEl'
  | 'vencimiento'
  | 'total'
  | 'saldoAlInicio'
  | 'referencia'
  | 'contrasenaDelCliente'
  | 'fechaDeContrasena'
  | 'fechaProbableDePago'
  | 'moneda'
  | 'tipoDeCambio'
  | 'estado'
  | 'sustituidoPorId'
  | 'sustituidoEl'
  | 'heredaVencimiento'
  | 'anuladoEn'
  | 'anuladoPor'
  | 'motivoDeAnulacion'
>;
type T = ColumnasDeDocumento;

/** Llaves compuestas: la base garantiza que todo es del mismo cliente y de la misma empresa. */
export const llavesDeDocumento = (t: T): ForeignKeyBuilder[] => [
  foreignKey({
    name: 'documentos_cuenta_fk',
    columns: [t.empresaId, t.cuentaId],
    foreignColumns: [empresas.id, empresas.cuentaId],
  }),
  foreignKey({
    name: 'documentos_cliente_fk',
    columns: [t.clienteId, t.cuentaId],
    foreignColumns: [clientes.id, clientes.cuentaId],
  }),
  foreignKey({
    name: 'documentos_libro_fk',
    columns: [t.documentoId, t.empresaId, t.destino],
    foreignColumns: [documentosDelLibro.id, documentosDelLibro.empresaId, documentosDelLibro.destino],
  }),
  foreignKey({
    name: 'documentos_venta_fk',
    columns: [t.ventaId, t.empresaId, t.clienteId],
    foreignColumns: [ventas.id, ventas.empresaId, ventas.clienteId],
  }),
  llaveDeLoDevuelto(t),
  llaveDeLaRebaja(t),
];

export const unicosEIndices = (t: T) => [...unicos(t), ...indices(t)];

const unicos = (t: T) => [
  unique('documentos_id_empresa_unico').on(t.id, t.empresaId),
  unique('documentos_id_cliente_unico').on(t.id, t.empresaId, t.clienteId),
  // Un documento ingresado desde «Clientes sin auxiliar» puede entrar más de una vez (lo que quede después fuera).
  uniqueIndex('documentos_documento_unico')
    .on(t.documentoId)
    .where(sql`${t.origen} = 'libro_de_ventas'`),
  unicoDeLoDevuelto(t),
  uniqueIndex('documentos_venta_vigente_unico')
    .on(t.empresaId, t.ventaId)
    .where(sql`${t.estado} = 'vigente' and ${t.ventaId} is not null`),
  unicoDeLaRebaja(t),
  uniqueIndex('documentos_saldo_inicial_unico')
    .on(t.empresaId, t.clienteId, t.tipo, sql`coalesce(${t.serie}, '')`, t.numero)
    .where(sql`${t.origen} = 'saldo_inicial' and ${t.estado} = 'vigente'`),
];

const indices = (t: T) => [
  index('documentos_documento_idx')
    .on(t.documentoId)
    .where(sql`${t.documentoId} is not null`),
  index('documentos_cliente_idx').on(t.empresaId, t.clienteId),
  index('documentos_origen_idx').on(t.empresaId, t.origen),
  index('documentos_vencimiento_idx')
    .on(t.empresaId, t.vencimiento)
    .where(sql`${t.estado} = 'vigente' and ${t.clase} = 'cargo'`),
  index('documentos_afectado_idx')
    .on(t.documentoAfectadoId)
    .where(sql`${t.documentoAfectadoId} is not null`),
  index('documentos_sustituido_idx')
    .on(t.sustituidoPorId)
    .where(sql`${t.sustituidoPorId} is not null`),
];

/** Lo del libro solo entra después de emitido si volvió a cubrir comprobantes de una factura anulada (VCJ-9). */
const restriccionDeLaEntrada = (t: T) =>
  check(
    'documentos_ingresado_segun_origen',
    sql`case ${t.origen} when 'sin_auxiliar' then ${t.ingresadoEl} is not null
      when 'libro_de_ventas' then ${t.ingresadoEl} is null or ${t.ingresadoEl} > ${t.fechaEmision}
      else ${t.ingresadoEl} is null end`,
  );

/** De dónde viene el documento y qué lleva según eso (§6.2, §12, §24.10-L1). */
export const restriccionesDeOrigen = (t: T) => [
  check('documentos_origen_valido', sql`${t.origen} in (${lista(ORIGENES_DE_DOCUMENTO)})`),
  check(
    'documentos_libro_segun_origen',
    sql`(${t.origen} in ('libro_de_ventas', 'sin_auxiliar')) = (${t.documentoId} is not null)`,
  ),
  restriccionDeLaEntrada(t),
  check('documentos_venta_segun_origen', sql`(${t.origen} = 'venta_de_control') = (${t.ventaId} is not null)`),
  check('documentos_destino_de_cartera', sql`${t.destino} = 'cuentas-por-cobrar'`),
  check(
    'documentos_tipo_de_saldo_inicial',
    sql`${t.origen} <> 'saldo_inicial' or ${t.tipo} in (${lista(TIPOS_DE_SALDO_INICIAL)})`,
  ),
  check(
    'documentos_tipo_de_venta_de_control',
    sql`(${t.origen} = 'venta_de_control') = (${t.tipo} = 'comprobante_interno')`,
  ),
  ...restriccionesDeLoDevuelto(t),
  restriccionDeLaRebaja(t),
  check('documentos_clase_valida', sql`${t.clase} in (${lista(CLASES_DE_DOCUMENTO)})`),
];

/** Importes, fechas y lo propio del saldo inicial. */
export const restriccionesDeImportes = (t: T) => [
  check('documentos_total_positivo', sql`${t.total} > 0`),
  check('documentos_vencimiento_solo_en_cargos', sql`(${t.clase} = 'cargo') = (${t.vencimiento} is not null)`),
  check(
    'documentos_vencimiento_posterior',
    sql`${t.vencimiento} is null or ${t.heredaVencimiento} or ${t.vencimiento} >= ${t.fechaEmision}`,
  ),
  check('documentos_vencimiento_heredado', sql`not ${t.heredaVencimiento} or ${t.origen} = 'libro_de_ventas'`),
  check(
    'documentos_saldo_al_inicio_valido',
    sql`${t.saldoAlInicio} is null or (${t.origen} = 'saldo_inicial' and ${t.saldoAlInicio} > 0 and ${t.saldoAlInicio} <= ${t.total})`,
  ),
  check('documentos_referencia_solo_en_saldo_inicial', sql`${t.referencia} is null or ${t.origen} = 'saldo_inicial'`),
  largoOpcional('documentos_referencia_larga', t.referencia, 100),
  largoOpcional('documentos_serie_larga', t.serie, 30),
  check('documentos_numero_largo', sql`char_length(btrim(${t.numero})) between 1 and 30`),
  soloQuetzales('documentos_solo_quetzales', t),
];

/** Lo que entrega el cliente al recibir la factura (VC-P16): solo los cargos. */
export const restriccionesDeContrasena = (t: T) => [
  check('documentos_contrasena_con_fecha', sql`(${t.contrasenaDelCliente} is null) = (${t.fechaDeContrasena} is null)`),
  check(
    'documentos_contrasena_solo_en_cargos',
    sql`${t.clase} = 'cargo' or num_nonnulls(${t.contrasenaDelCliente}, ${t.fechaProbableDePago}) = 0`,
  ),
  largoOpcional('documentos_contrasena_larga', t.contrasenaDelCliente, 60),
];

/** Vigente, anulado o sustituido (por otro documento, con su fecha). */
export const restriccionesDeEstado = (t: T) => [
  check('documentos_estado_valido', sql`${t.estado} in (${lista(ESTADOS_DE_DOCUMENTO)})`),
  check(
    'documentos_sustitucion_completa',
    sql`(${t.estado} = 'sustituido') = (num_nonnulls(${t.sustituidoPorId}, ${t.sustituidoEl}) = 2)
      and num_nonnulls(${t.sustituidoPorId}, ${t.sustituidoEl}) in (0, 2)`,
  ),
  ...restriccionesDeAnulacion('documentos', t, 'anulado'),
];

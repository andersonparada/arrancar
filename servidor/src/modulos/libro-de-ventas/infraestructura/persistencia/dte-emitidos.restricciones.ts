import { sql } from 'drizzle-orm';
import {
  check,
  foreignKey,
  index,
  unique,
  uniqueIndex,
  type AnyPgColumn,
  type ForeignKeyBuilder,
} from 'drizzle-orm/pg-core';
import { clientes } from '../../../terceros/infraestructura/persistencia/clientes.tablas.js';
import { ESTADOS_DE_DTE, MOTIVOS_DE_BLOQUEO } from '../../dominio/bandeja/estado-de-dte.js';
import { CLASES_FISCALES } from '../../dominio/calculo-de-lineas.js';
import { TIPOS_DE_IDENTIFICACION } from '../../dominio/receptor.js';
import { TIPOS_DTE } from '../../dominio/tipos-de-documento.js';
import { conceptosDeIngreso } from './conceptos-de-ingreso.tablas.js';
import { documentos } from './documentos.tablas.js';
import { lotesDeDte } from './lotes-de-dte.tablas.js';

const comillas = (valores: readonly string[]) => sql.raw(valores.map((valor) => `'${valor}'`).join(', '));
/** Mayúsculas, sin espacios y de 1 a 40 letras: lo mismo que pide `documentos` para serie y número. */
const textoDeSerieONumero = (columna: AnyPgColumn) =>
  sql`char_length(btrim(${columna})) between 1 and 40 and btrim(${columna}) = upper(btrim(${columna})) and btrim(${columna}) !~ '\\s'`;

/** Las columnas de `dte_emitidos` que usan las restricciones (la tabla las pasa desde su callback). */
export type ColumnasDeDteEmitido = Record<
  | 'id'
  | 'empresaId'
  | 'cuentaId'
  | 'autorizacionFel'
  | 'tipoDte'
  | 'serie'
  | 'numero'
  | 'fechaEmision'
  | 'nitEmisor'
  | 'codigoDeEstablecimiento'
  | 'tipoDeIdentificacion'
  | 'nitReceptor'
  | 'nombreReceptor'
  | 'total'
  | 'iva'
  | 'otrosImpuestos'
  | 'moneda'
  | 'filaOriginal'
  | 'estadoSat'
  | 'anuladoEnLaSatEl'
  | 'loteId'
  | 'primerLoteId'
  | 'estado'
  | 'documentoId'
  | 'motivoDeDescarte'
  | 'descartadoEn'
  | 'descartadoPor'
  | 'motivoDeBloqueo'
  | 'clienteId'
  | 'conceptoDeIngresoId'
  | 'tipoDeLinea'
  | 'claseFiscal'
  | 'destino'
  | 'documentoAfectadoId',
  AnyPgColumn
>;

type T = ColumnasDeDteEmitido;

/** Los datos del DTE tal como los dice la SAT. */
export const restriccionesDelDte = (t: T) => [
  check('dte_emitidos_tipo_dte_valido', sql`${t.tipoDte} in (${comillas(TIPOS_DTE)})`),
  check('dte_emitidos_serie_valida', textoDeSerieONumero(t.serie)),
  check('dte_emitidos_numero_valido', textoDeSerieONumero(t.numero)),
  check('dte_emitidos_nit_emisor_valido', sql`${t.nitEmisor} ~ '^[0-9]{1,12}[0-9K]$'`),
  check(
    'dte_emitidos_establecimiento_positivo',
    sql`${t.codigoDeEstablecimiento} is null or ${t.codigoDeEstablecimiento} > 0`,
  ),
  check('dte_emitidos_identificacion_valida', sql`${t.tipoDeIdentificacion} in (${comillas(TIPOS_DE_IDENTIFICACION)})`),
  check('dte_emitidos_cf_con_nit_cf', sql`${t.tipoDeIdentificacion} <> 'cf' or ${t.nitReceptor} = 'CF'`),
  check('dte_emitidos_nit_receptor_largo', sql`char_length(btrim(${t.nitReceptor})) between 1 and 20`),
  check('dte_emitidos_nombre_receptor_largo', sql`char_length(btrim(${t.nombreReceptor})) between 1 and 200`),
  check('dte_emitidos_total_positivo', sql`${t.total} > 0`),
  check('dte_emitidos_iva_no_negativo', sql`${t.iva} >= 0`),
  check('dte_emitidos_otros_impuestos_no_negativo', sql`${t.otrosImpuestos} >= 0`),
  check('dte_emitidos_otros_impuestos_cuadran', sql`${t.iva} + ${t.otrosImpuestos} <= ${t.total}`),
  check('dte_emitidos_moneda_en_quetzales', sql`${t.moneda} = 'GTQ'`),
  check('dte_emitidos_fila_original_chica', sql`pg_column_size(${t.filaOriginal}) <= 16384`),
  check('dte_emitidos_estado_sat_valido', sql`${t.estadoSat} in ('vigente', 'anulado')`),
  check('dte_emitidos_anulado_con_fecha', sql`(${t.estadoSat} = 'anulado') = (${t.anuladoEnLaSatEl} is not null)`),
];

/** El estado en la bandeja y sus datos obligatorios. */
export const restriccionesDelEstado = (t: T) => [
  check('dte_emitidos_estado_valido', sql`${t.estado} in (${comillas(ESTADOS_DE_DTE)})`),
  check('dte_emitidos_registrado_con_documento', sql`(${t.estado} = 'registrado') = (${t.documentoId} is not null)`),
  check(
    'dte_emitidos_descarte_completo',
    sql`(${t.estado} = 'descartado') = (${t.motivoDeDescarte} is not null and ${t.descartadoEn} is not null and ${t.descartadoPor} is not null)`,
  ),
  check(
    'dte_emitidos_motivo_de_descarte_largo',
    sql`${t.motivoDeDescarte} is null or char_length(btrim(${t.motivoDeDescarte})) between 1 and 300`,
  ),
  check('dte_emitidos_bloqueo_con_motivo', sql`(${t.estado} = 'bloqueado') = (${t.motivoDeBloqueo} is not null)`),
  check(
    'dte_emitidos_motivo_de_bloqueo_valido',
    sql`${t.motivoDeBloqueo} is null or ${t.motivoDeBloqueo} in (${comillas(MOTIVOS_DE_BLOQUEO)})`,
  ),
];

/** Lo que el usuario completa antes de registrar. */
export const restriccionesDelBorrador = (t: T) => [
  check('dte_emitidos_destino_valido', sql`${t.destino} is null or ${t.destino} in ('cuentas-por-cobrar', 'ninguno')`),
  check('dte_emitidos_tipo_de_linea_valido', sql`${t.tipoDeLinea} is null or ${t.tipoDeLinea} in ('bien', 'servicio')`),
  check(
    'dte_emitidos_clase_fiscal_valida',
    sql`${t.claseFiscal} is null or ${t.claseFiscal} in (${comillas(CLASES_FISCALES)})`,
  ),
  check(
    'dte_emitidos_nota_con_factura',
    sql`${t.documentoAfectadoId} is null or ${t.tipoDte} in ('NCRE', 'NDEB', 'NABN')`,
  ),
];

/** Llaves únicas y foráneas hacia los lotes: la autorización no se repite en la empresa. */
export const llavesDeDteEmitido = (t: T) => [
  unique('dte_emitidos_autorizacion_unica').on(t.empresaId, t.autorizacionFel),
  unique('dte_emitidos_id_empresa_unico').on(t.id, t.empresaId),
  foreignKey({
    name: 'dte_emitidos_lote_fk',
    columns: [t.loteId, t.empresaId],
    foreignColumns: [lotesDeDte.id, lotesDeDte.empresaId],
  }),
  foreignKey({
    name: 'dte_emitidos_primer_lote_fk',
    columns: [t.primerLoteId, t.empresaId],
    foreignColumns: [lotesDeDte.id, lotesDeDte.empresaId],
  }),
];

/** Llaves hacia lo registrado (un documento), el concepto y el cliente. */
export const llavesDeLoRegistrado = (t: T): ForeignKeyBuilder[] => [
  foreignKey({
    name: 'dte_emitidos_documento_fk',
    columns: [t.documentoId, t.empresaId],
    foreignColumns: [documentos.id, documentos.empresaId],
  }),
  foreignKey({
    name: 'dte_emitidos_documento_afectado_fk',
    columns: [t.documentoAfectadoId, t.empresaId],
    foreignColumns: [documentos.id, documentos.empresaId],
  }),
  foreignKey({
    name: 'dte_emitidos_concepto_fk',
    columns: [t.conceptoDeIngresoId, t.empresaId],
    foreignColumns: [conceptosDeIngreso.id, conceptosDeIngreso.empresaId],
  }),
  foreignKey({
    name: 'dte_emitidos_cliente_fk',
    columns: [t.clienteId, t.cuentaId],
    foreignColumns: [clientes.id, clientes.cuentaId],
  }),
];

/** Índices de consulta y de las llaves foráneas; un documento tiene una sola fila de la bandeja. */
export const indicesDeDteEmitido = (t: T) => [
  uniqueIndex('dte_emitidos_documento_unico')
    .on(t.documentoId)
    .where(sql`${t.documentoId} is not null`),
  index('dte_emitidos_bandeja_idx').on(t.empresaId, t.estado, t.fechaEmision),
  index('dte_emitidos_receptor_idx').on(t.empresaId, t.nitReceptor),
  index('dte_emitidos_lote_idx').on(t.loteId),
  index('dte_emitidos_primer_lote_idx').on(t.primerLoteId),
  index('dte_emitidos_cliente_idx')
    .on(t.clienteId)
    .where(sql`${t.clienteId} is not null`),
  index('dte_emitidos_concepto_idx')
    .on(t.conceptoDeIngresoId)
    .where(sql`${t.conceptoDeIngresoId} is not null`),
  index('dte_emitidos_afectado_idx')
    .on(t.documentoAfectadoId)
    .where(sql`${t.documentoAfectadoId} is not null`),
];

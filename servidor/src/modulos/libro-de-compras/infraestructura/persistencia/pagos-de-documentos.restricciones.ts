import { sql } from 'drizzle-orm';
import { check, foreignKey, index, unique, uniqueIndex, type AnyPgColumn } from 'drizzle-orm/pg-core';
import { movimientos } from '../../../bancos/infraestructura/persistencia/movimientos.tablas.js';
import { documentos } from './documentos.tablas.js';

type T = Record<
  | 'id'
  | 'empresaId'
  | 'documentoId'
  | 'notaId'
  | 'sentido'
  | 'forma'
  | 'fecha'
  | 'monto'
  | 'retencionNoPracticada'
  | 'tratoDeLaRetencion'
  | 'movimientoBancarioId'
  | 'medioDelTercero'
  | 'conDineroGuardado'
  | 'conMovimientoGuardado'
  | 'observacion'
  | 'corrigeAId'
  | 'esAclaracion'
  | 'estado'
  | 'anuladoEn'
  | 'anuladoPor'
  | 'motivoDeAnulacion',
  AnyPgColumn
>;

const dominios = (t: T) => [
  check('pagos_de_documentos_sentido_valido', sql`${t.sentido} in ('pago', 'devolucion')`),
  check(
    'pagos_de_documentos_forma_valida',
    sql`${t.forma} in ('efectivo', 'banco', 'propietario', 'por_aclarar', 'contador')`,
  ),
  check('pagos_de_documentos_estado_valido', sql`${t.estado} in ('vigente', 'anulado')`),
  check('pagos_de_documentos_trato_valido', sql`${t.tratoDeLaRetencion} in ('absorbida', 'por_cobrar')`),
  check('pagos_de_documentos_medio_valido', sql`${t.medioDelTercero} in ('banco', 'efectivo')`),
  check('pagos_de_documentos_observacion_larga', sql`char_length(btrim(${t.observacion})) between 1 and 300`),
  check('pagos_de_documentos_monto_positivo', sql`${t.monto} > 0`),
];

const coherencias = (t: T) => [
  check(
    'pagos_de_documentos_retencion_coherente',
    sql`(${t.retencionNoPracticada} > 0) = (${t.tratoDeLaRetencion} is not null) and ${t.retencionNoPracticada} >= 0
        and (${t.retencionNoPracticada} = 0 or (${t.sentido} = 'pago' and ${t.retencionNoPracticada} <= ${t.monto}))`,
  ),
  check('pagos_de_documentos_movimiento_de_banco', sql`${t.movimientoBancarioId} is null or ${t.forma} = 'banco'`),
  check('pagos_de_documentos_dinero_guardado', sql`not ${t.conDineroGuardado} or ${t.forma} = 'efectivo'`),
  check('pagos_de_documentos_movimiento_guardado', sql`not ${t.conMovimientoGuardado} or ${t.conDineroGuardado}`),
  check('pagos_de_documentos_medio_del_tercero', sql`${t.medioDelTercero} is null or ${t.forma} = 'propietario'`),
  check('pagos_de_documentos_nota_en_devolucion', sql`${t.notaId} is null or ${t.sentido} = 'devolucion'`),
  check('pagos_de_documentos_por_aclarar_es_pago', sql`${t.forma} <> 'por_aclarar' or ${t.sentido} = 'pago'`),
  check('pagos_de_documentos_aclaracion_con_origen', sql`not ${t.esAclaracion} or ${t.corrigeAId} is not null`),
  check(
    'pagos_de_documentos_anulacion_completa',
    sql`(${t.estado} = 'anulado') = (${t.anuladoEn} is not null and ${t.anuladoPor} is not null and ${t.motivoDeAnulacion} is not null)`,
  ),
];

const llaves = (t: T) => [
  unique('pagos_de_documentos_id_empresa_unico').on(t.id, t.empresaId),
  foreignKey({
    name: 'pagos_de_documentos_documento_fk',
    columns: [t.documentoId, t.empresaId],
    foreignColumns: [documentos.id, documentos.empresaId],
  }),
  foreignKey({
    name: 'pagos_de_documentos_nota_fk',
    columns: [t.notaId, t.empresaId],
    foreignColumns: [documentos.id, documentos.empresaId],
  }),
  foreignKey({
    name: 'pagos_de_documentos_movimiento_fk',
    columns: [t.movimientoBancarioId, t.empresaId],
    foreignColumns: [movimientos.id, movimientos.empresaId],
  }),
  foreignKey({
    name: 'pagos_de_documentos_corrige_fk',
    columns: [t.corrigeAId, t.empresaId],
    foreignColumns: [t.id, t.empresaId],
  }),
];

const indices = (t: T) => [
  uniqueIndex('pagos_de_documentos_un_pago_vigente')
    .on(t.documentoId)
    .where(sql`${t.sentido} = 'pago' and ${t.estado} = 'vigente'`),
  index('pagos_de_documentos_fecha_idx').on(t.empresaId, t.fecha),
  index('pagos_de_documentos_documento_idx').on(t.empresaId, t.documentoId),
  index('pagos_de_documentos_movimiento_idx')
    .on(t.empresaId, t.movimientoBancarioId)
    .where(sql`${t.movimientoBancarioId} is not null`),
  index('pagos_de_documentos_por_aclarar_idx')
    .on(t.empresaId)
    .where(sql`${t.forma} = 'por_aclarar' and ${t.estado} = 'vigente'`),
  index('pagos_de_documentos_nota_idx').on(t.notaId, t.empresaId),
  index('pagos_de_documentos_corrige_idx').on(t.corrigeAId, t.empresaId),
];

/** Los dominios, coherencias, llaves e índices de `pagos_de_documentos`. */
export const restriccionesDePagos = (t: T) => [...dominios(t), ...coherencias(t), ...llaves(t), ...indices(t)];

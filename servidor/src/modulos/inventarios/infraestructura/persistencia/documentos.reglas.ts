import { sql } from 'drizzle-orm';
import { check, type AnyPgColumn } from 'drizzle-orm/pg-core';
import { enSql } from '../../../core/base-datos/restricciones.js';
import {
  CAUSAS_DE_DOCUMENTO,
  CAUSAS_DE_ENTRADA,
  CAUSAS_DE_SALIDA_ESPECIAL,
  CLASES_CON_ORIGEN,
  CLASES_CON_ORIGEN_OPCIONAL,
  CLASES_QUE_RECLASIFICAN,
  CLASES_DE_DOCUMENTO,
  CLASES_DEL_LIBRO,
  DESTINOS_GUARDADOS,
} from '../../dominio/documento.js';

type Columnas = Record<
  | 'clase'
  | 'numero'
  | 'bodegaId'
  | 'documentoDeCompraId'
  | 'documentoRelacionadoId'
  | 'bodegaDeDestinoId'
  | 'estadoDeTraslado'
  | 'causa'
  | 'serieFel'
  | 'numeroFel'
  | 'autorizacionFel'
  | 'ajusteId'
  | 'moduloDeOrigen'
  | 'documentoDeOrigenId'
  | 'destino'
  | 'conceptoDeGastoId'
  | 'activoFijoId'
  | 'usoDeLaObra'
  | 'entregadoA'
  | 'soporte'
  | 'observaciones'
  | 'estado'
  | 'anuladoEn'
  | 'anuladoPor'
  | 'motivoDeAnulacion',
  AnyPgColumn
>;

const largo = (columna: AnyPgColumn, maximo: number) =>
  sql`${columna} is null or char_length(btrim(${columna})) between 1 and ${sql.raw(String(maximo))}`;

/** Los checks de §5.9 que la base garantiza aunque se escriba sin pasar por el dominio. */
export function reglasDeDocumento(t: Columnas) {
  return [
    check('documentos_clase_valida', sql`${t.clase} in (${enSql(CLASES_DE_DOCUMENTO)})`),
    check('documentos_numero_positivo', sql`${t.numero} > 0`),
    check('documentos_estado', sql`${t.estado} in ('vigente', 'anulado')`),
    check('documentos_destino_segun_clase', sql`(${t.clase} = 'salida_por_consumo') = (${t.destino} is not null)`),
    check('documentos_destino_valido', sql`${t.destino} is null or ${t.destino} in (${enSql(DESTINOS_GUARDADOS)})`),
    check(
      'documentos_concepto_segun_destino',
      sql`coalesce(${t.destino} in ('gasto', 'mantenimiento_de_activo_fijo'), false) = (${t.conceptoDeGastoId} is not null) or coalesce(${t.destino} = 'otro_modulo', false)`,
    ),
    check(
      'documentos_activo_fijo_segun_destino',
      sql`coalesce(${t.destino} in ('obra_de_activo_fijo', 'mantenimiento_de_activo_fijo'), false) = (${t.activoFijoId} is not null)`,
    ),
    check(
      'documentos_uso_de_la_obra_segun_destino',
      sql`coalesce(${t.destino} = 'obra_de_activo_fijo', false) = (${t.usoDeLaObra} is not null)`,
    ),
    check(
      'documentos_uso_de_la_obra_valido',
      sql`${t.usoDeLaObra} is null or ${t.usoDeLaObra} in ('material_de_obra', 'mercaderia_para_uso_propio')`,
    ),
  ];
}

/** Lo propio de las dos mitades de un traslado (§5.9): destino y estado solo en la salida; la entrada, ligada a ella. */
export function reglasDeTraslado(t: Columnas) {
  return [
    check(
      'documentos_traslado_destino_segun_clase',
      sql`(${t.clase} = 'salida_de_traslado') = (${t.bodegaDeDestinoId} is not null)`,
    ),
    check(
      'documentos_traslado_estado_segun_clase',
      sql`(${t.clase} = 'salida_de_traslado') = (${t.estadoDeTraslado} is not null)`,
    ),
    check(
      'documentos_traslado_estado_valido',
      sql`${t.estadoDeTraslado} is null or ${t.estadoDeTraslado} in ('en_transito', 'recibido')`,
    ),
    check(
      'documentos_traslado_a_otra_bodega',
      sql`${t.bodegaDeDestinoId} is null or ${t.bodegaDeDestinoId} <> ${t.bodegaId}`,
    ),
    check(
      'documentos_recepcion_ligada',
      sql`${t.clase} <> 'entrada_de_traslado' or ${t.documentoRelacionadoId} is not null`,
    ),
  ];
}

/** La devolución de una salida a obra va ligada a ella (U-7). */
export function reglasDeDevolucionDeObra(t: Columnas) {
  return [
    check(
      'documentos_devolucion_de_obra_ligada',
      sql`${t.clase} <> 'devolucion_de_obra' or ${t.documentoRelacionadoId} is not null`,
    ),
  ];
}

/** Soporte, textos y anulación. */
export function reglasDeTextoYAnulacion(t: Columnas) {
  return [
    check(
      'documentos_bodega_segun_clase',
      sql`(${t.clase} in ('rebaja_de_costo', 'costo_adicional')) = (${t.bodegaId} is null)`,
    ),
    check(
      'documentos_compra_segun_clase',
      sql`${t.clase} = 'costo_adicional' or (${t.clase} = 'rebaja_de_costo' and ${t.moduloDeOrigen} is not null and ${t.documentoDeCompraId} is null) or (${t.clase} in (${enSql(CLASES_DEL_LIBRO)})) = (${t.documentoDeCompraId} is not null)`,
    ),
    check(
      'documentos_origen_del_costo_adicional',
      sql`${t.clase} <> 'costo_adicional' or ${t.moduloDeOrigen} is not null or (${t.documentoDeCompraId} is null) = (${t.soporte} is not null)`,
    ),
    check('documentos_soporte_largo', sql`${largo(t.soporte, 150)}`),
    check('documentos_entregado_a_largo', sql`${largo(t.entregadoA, 150)}`),
    check('documentos_observaciones_largo', sql`${largo(t.observaciones, 500)}`),
    check(
      'documentos_anulacion_completa',
      sql`(${t.estado} = 'anulado') = (${t.anuladoEn} is not null and ${t.anuladoPor} is not null and ${t.motivoDeAnulacion} is not null)`,
    ),
    check('documentos_motivo_largo', sql`${largo(t.motivoDeAnulacion, 300)}`),
  ];
}

/**
 * Las clases que ordena otro módulo llevan quién y con qué documento; las demás, ninguno (A-14, §7.1). El costo adicional
 * y la rebaja de costo lo llevan solo cuando los pide el origen (el cierre de un ciclo, `ajustar_costo_de_origen`). La
 * ajuste y la salida especial, cuando reemplazan la salida de una venta anulada, y entonces dicen cuál (VCJ-4j). La
 * salida por consumo lo lleva cuando su destino es `otro_modulo` (INV-GA); el concepto de gasto es opcional en ese destino.
 */
export function reglasDeOrigen(t: Columnas) {
  return [
    check(
      'documentos_origen_segun_clase',
      sql`${t.clase} in (${enSql(CLASES_CON_ORIGEN_OPCIONAL)}) or (${t.clase} in (${enSql(CLASES_CON_ORIGEN)}) or coalesce(${t.destino} = 'otro_modulo', false)) = (${t.moduloDeOrigen} is not null)`,
    ),
    check(
      'documentos_reclasificacion_ligada',
      sql`${t.clase} not in (${enSql(CLASES_QUE_RECLASIFICAN)}) or (${t.moduloDeOrigen} is null) = (${t.documentoRelacionadoId} is null)`,
    ),
    check('documentos_origen_completo', sql`(${t.moduloDeOrigen} is null) = (${t.documentoDeOrigenId} is null)`),
    check('documentos_modulo_de_origen_largo', sql`${largo(t.moduloDeOrigen, 60)}`),
  ];
}

/** Lo propio de la entrada manual, la salida especial y el ajuste: su causa, su soporte, su FEL y el ajuste de que nace. */
export function reglasDeCausaYSoporte(t: Columnas) {
  return [
    check(
      'documentos_causa_segun_clase',
      sql`(${t.clase} in ('entrada_manual', 'salida_especial')) = (${t.causa} is not null)`,
    ),
    check('documentos_causa_valida', sql`${t.causa} is null or ${t.causa} in (${enSql(CAUSAS_DE_DOCUMENTO)})`),
    check(
      'documentos_causa_valida_para_la_clase',
      sql`${t.causa} is null or (${t.clase} = 'entrada_manual' and ${t.causa} in (${enSql(CAUSAS_DE_ENTRADA)})) or (${t.clase} = 'salida_especial' and ${t.causa} in (${enSql(CAUSAS_DE_SALIDA_ESPECIAL)}))`,
    ),
    check(
      'documentos_soporte_obligatorio',
      sql`${t.clase} not in ('entrada_manual', 'salida_especial') or ${t.soporte} is not null`,
    ),
    check('documentos_ajuste_segun_clase', sql`(${t.clase} = 'ajuste') = (${t.ajusteId} is not null)`),
    check(
      'documentos_fel_de_salida_especial',
      sql`${t.clase} = 'salida_especial' or (${t.serieFel} is null and ${t.numeroFel} is null and ${t.autorizacionFel} is null)`,
    ),
    check('documentos_serie_fel_largo', sql`${largo(t.serieFel, 60)}`),
    check('documentos_numero_fel_largo', sql`${largo(t.numeroFel, 60)}`),
  ];
}

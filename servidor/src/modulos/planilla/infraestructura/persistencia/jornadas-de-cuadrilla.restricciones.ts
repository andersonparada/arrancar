import { sql } from 'drizzle-orm';
import { check, index, unique, uniqueIndex, type AnyPgColumn } from 'drizzle-orm/pg-core';
import { enSql, textoRecortado } from '../../../core/base-datos/restricciones.js';
import { CLASES_DE_CUADRILLA } from '../../dominio/cuadrillas/datos-de-cuadrilla.js';
import { ESTADOS_DE_JORNADA, ORIGENES_DE_JORNADA } from '../../dominio/cuadrillas/datos-de-jornada.js';

type Columnas = Record<
  | 'id'
  | 'empresaId'
  | 'cuadrillaId'
  | 'clase'
  | 'localidadId'
  | 'grupoDePagoId'
  | 'fecha'
  | 'personas'
  | 'jornales'
  | 'unidades'
  | 'unidad'
  | 'conceptoDeUnidadesId'
  | 'tarifaDiaria'
  | 'tarifaPorUnidad'
  | 'origen'
  | 'documentoDeOrigenId'
  | 'repartidaEn'
  | 'repartidaPor'
  | 'estado'
  | 'anuladaEn'
  | 'anuladaPor'
  | 'motivoDeAnulacion'
  | 'observaciones',
  AnyPgColumn
>;

export function indicesDeJornada(t: Columnas) {
  return [
    unique('jornadas_de_cuadrilla_ubicacion_unico').on(t.id, t.localidadId, t.grupoDePagoId, t.empresaId),
    uniqueIndex('jornadas_de_cuadrilla_origen_unico')
      .on(t.empresaId, t.origen, t.documentoDeOrigenId, t.cuadrillaId)
      .where(sql`${t.estado} = 'vigente' and ${t.documentoDeOrigenId} is not null`),
    index('jornadas_de_cuadrilla_cuadrilla_idx').on(t.cuadrillaId, t.fecha),
    index('jornadas_de_cuadrilla_localidad_idx').on(t.localidadId, t.fecha),
    index('jornadas_de_cuadrilla_fecha_idx').on(t.empresaId, t.fecha),
    ...indicesParciales(t),
  ];
}

function indicesParciales(t: Columnas) {
  return [
    index('jornadas_de_cuadrilla_grupo_idx')
      .on(t.grupoDePagoId, t.fecha)
      .where(sql`${t.grupoDePagoId} is not null`),
    index('jornadas_de_cuadrilla_concepto_de_unidades_idx')
      .on(t.conceptoDeUnidadesId)
      .where(sql`${t.conceptoDeUnidadesId} is not null`),
    index('jornadas_de_cuadrilla_sin_repartir_idx')
      .on(t.grupoDePagoId, t.fecha)
      .where(sql`${t.clase} = 'propia' and ${t.estado} = 'vigente' and ${t.repartidaEn} is null`),
  ];
}

export function reglasDeJornada(t: Columnas) {
  return [
    check(
      'jornadas_de_cuadrilla_clase_valida',
      sql`${t.clase} in (${enSql(CLASES_DE_CUADRILLA)}) and (${t.clase} = 'propia') = (${t.grupoDePagoId} is not null)`,
    ),
    ...reglasDeCantidades(t),
    ...reglasDeOrigenYEstado(t),
  ];
}

function reglasDeCantidades(t: Columnas) {
  return [
    check(
      'jornadas_de_cuadrilla_cantidades_validas',
      sql`${t.personas} between 1 and 1000 and ${t.jornales} > 0 and ${t.jornales} <= ${t.personas} and mod(${t.jornales}, 0.5) = 0 and (${t.unidades} is null or ${t.unidades} > 0)`,
    ),
    check(
      'jornadas_de_cuadrilla_propia_repartible',
      sql`${t.clase} <> 'propia' or (${t.personas} <= 200 and ${t.jornales} >= ${t.personas} * 0.5)`,
    ),
    check(
      'jornadas_de_cuadrilla_unidades_completas',
      sql`(${t.unidades} is null) = (${t.unidad} is null) and ${textoRecortado(t.unidad, 30)} and (${t.conceptoDeUnidadesId} is not null) = (${t.clase} = 'propia' and ${t.unidades} is not null)`,
    ),
    check(
      'jornadas_de_cuadrilla_tarifas_de_contratista',
      sql`(${t.clase} = 'contratista' or (${t.tarifaDiaria} is null and ${t.tarifaPorUnidad} is null)) and (${t.tarifaDiaria} is null or ${t.tarifaDiaria} > 0) and (${t.tarifaPorUnidad} is null or ${t.tarifaPorUnidad} > 0)`,
    ),
  ];
}

function reglasDeOrigenYEstado(t: Columnas) {
  return [
    check(
      'jornadas_de_cuadrilla_origen_valido',
      sql`${t.origen} in (${enSql(ORIGENES_DE_JORNADA)}) and (${t.origen} = 'manual') = (${t.documentoDeOrigenId} is null)`,
    ),
    check(
      'jornadas_de_cuadrilla_reparto_valido',
      sql`(${t.repartidaEn} is null) = (${t.repartidaPor} is null) and (${t.repartidaEn} is null or ${t.clase} = 'propia')`,
    ),
    check('jornadas_de_cuadrilla_estado_valido', sql`${t.estado} in (${enSql(ESTADOS_DE_JORNADA)})`),
    check(
      'jornadas_de_cuadrilla_anulacion_completa',
      sql`(${t.estado} = 'anulada') = (${t.anuladaEn} is not null) and (${t.anuladaEn} is null) = (${t.anuladaPor} is null) and (${t.anuladaEn} is null) = (${t.motivoDeAnulacion} is null) and (${t.motivoDeAnulacion} is null or char_length(${t.motivoDeAnulacion}) between 1 and 300)`,
    ),
    check('jornadas_de_cuadrilla_observaciones_validas', textoRecortado(t.observaciones, 300)),
  ];
}

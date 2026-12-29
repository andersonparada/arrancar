import { sql } from 'drizzle-orm';
import {
  check,
  foreignKey,
  index,
  unique,
  uniqueIndex,
  type AnyPgColumn,
  type ExtraConfigColumn,
} from 'drizzle-orm/pg-core';
import { parcelas } from './parcelas.tablas.js';

type Columnas = Record<
  | 'id'
  | 'empresaId'
  | 'parcelaId'
  | 'localidadId'
  | 'metodo'
  | 'formatoDeArchivo'
  | 'sistemaDeOrigen'
  | 'realizadoPor'
  | 'geometria'
  | 'geometriaDelPlano'
  | 'esquinas'
  | 'vertices'
  | 'areaCalculadaM2'
  | 'perimetroM'
  | 'margenM2'
  | 'precisionTipicaM'
  | 'precisionPeorM'
  | 'errorDeCierreM'
  | 'nombreDeArchivo'
  | 'huellaDeArchivo'
  | 'enElPlano'
  | 'claveDeIdempotencia'
  | 'estado'
  | 'anuladoEn'
  | 'anuladoPor'
  | 'motivoDeAnulacion',
  AnyPgColumn
> & { hechoEl: ExtraConfigColumn };

export function llavesEIndicesDeDibujo(t: Columnas) {
  return [
    foreignKey({
      name: 'dibujos_parcela_fk',
      columns: [t.parcelaId, t.empresaId, t.localidadId],
      foreignColumns: [parcelas.id, parcelas.empresaId, parcelas.localidadId],
    }),
    // Destino de la llave de las mediciones: una medición no apunta al dibujo de otra parcela.
    unique('dibujos_id_empresa_parcela_unico').on(t.id, t.empresaId, t.parcelaId),
    unique('dibujos_clave_unica').on(t.empresaId, t.claveDeIdempotencia),
    uniqueIndex('dibujos_en_el_plano_unico')
      .on(t.parcelaId)
      .where(sql`${t.enElPlano}`),
    index('dibujos_parcela_idx').on(t.parcelaId, t.hechoEl.desc()),
    index('dibujos_plano_idx')
      .on(t.empresaId, t.localidadId)
      .where(sql`${t.enElPlano}`),
  ];
}

/** Las reglas de forma; el dominio y Zod las repiten para dar mensajes claros. */
export function reglasDeDibujo(t: Columnas) {
  return [...reglasDelOrigen(t), ...reglasDeLaForma(t), ...reglasDeLaPrecision(t), ...reglasDelEstado(t)];
}

function reglasDelOrigen(t: Columnas) {
  return [
    check('dibujos_metodo_valido', sql`${t.metodo} in ('esquinas', 'recorrido', 'mixto', 'archivo', 'tabla')`),
    check(
      'dibujos_formato_valido',
      sql`(${t.metodo} = 'archivo') = (${t.formatoDeArchivo} is not null) and (${t.formatoDeArchivo} is null or ${t.formatoDeArchivo} in ('kml', 'kmz', 'gpx', 'dxf'))`,
    ),
    check('dibujos_sistema_valido', sql`${t.sistemaDeOrigen} in ('wgs84', 'gtm', 'utm15', 'utm16')`),
    check(
      'dibujos_realizado_por_valido',
      sql`${t.realizadoPor} is null or char_length(trim(${t.realizadoPor})) between 1 and 120`,
    ),
    check('dibujos_archivo_completo', sql`(${t.nombreDeArchivo} is null) = (${t.huellaDeArchivo} is null)`),
  ];
}

function reglasDeLaForma(t: Columnas) {
  return [
    check('dibujos_geometria_valida', sql`${t.geometria}->>'type' = 'MultiPolygon'`),
    check('dibujos_geometria_de_tamano', sql`octet_length(${t.geometria}::text) <= 262144`),
    check('dibujos_geometria_del_plano_valida', sql`${t.geometriaDelPlano}->>'type' = 'MultiPolygon'`),
    check('dibujos_geometria_del_plano_de_tamano', sql`octet_length(${t.geometriaDelPlano}::text) <= 16384`),
    check('dibujos_esquinas_de_tamano', sql`${t.esquinas} is null or octet_length(${t.esquinas}::text) <= 262144`),
    check('dibujos_vertices_validos', sql`${t.vertices} between 3 and 2000`),
    check(
      'dibujos_medidas_positivas',
      sql`${t.areaCalculadaM2} > 0 and ${t.perimetroM} > 0 and (${t.margenM2} is null or ${t.margenM2} >= 0)`,
    ),
  ];
}

function reglasDeLaPrecision(t: Columnas) {
  const caminado = sql`${t.metodo} in ('esquinas', 'recorrido', 'mixto')`;
  return [
    check(
      'dibujos_precision_de_la_caminata',
      sql`(${caminado}) = (${t.precisionTipicaM} is not null) and (${caminado}) = (${t.precisionPeorM} is not null) and (${t.precisionTipicaM} is null or ${t.precisionPeorM} >= ${t.precisionTipicaM})`,
    ),
    check('dibujos_cierre_valido', sql`${t.errorDeCierreM} is null or ${t.errorDeCierreM} >= 0`),
  ];
}

function reglasDelEstado(t: Columnas) {
  return [
    check('dibujos_estado_valido', sql`${t.estado} in ('vigente', 'anulado')`),
    check('dibujos_plano_solo_vigente', sql`not ${t.enElPlano} or ${t.estado} = 'vigente'`),
    check(
      'dibujos_anulacion_completa',
      sql`(${t.estado} = 'anulado') = (${t.anuladoEn} is not null and ${t.anuladoPor} is not null and ${t.motivoDeAnulacion} is not null)`,
    ),
    check(
      'dibujos_motivo_valido',
      sql`${t.motivoDeAnulacion} is null or char_length(trim(${t.motivoDeAnulacion})) between 1 and 300`,
    ),
  ];
}

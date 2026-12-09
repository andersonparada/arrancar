import { sql } from 'drizzle-orm';
import { check, foreignKey, type AnyPgColumn } from 'drizzle-orm/pg-core';
import { enSql, textoRecortado } from '../../../core/base-datos/restricciones.js';
import { localidades } from '../../../empresas/infraestructura/persistencia/localidades.tablas.js';
import { parcelas } from '../../../parcelas/infraestructura/persistencia/parcelas.tablas.js';
import { CLASES_DE_TRASLADO, ESTADOS_DE_TRASLADO } from '../../dominio/traslado.js';
import { lotes } from './lotes.tablas.js';

/** Las columnas de `traslados` que usan sus restricciones (la tabla se pasa a sí misma). */
type Columnas = Record<
  | 'empresaId'
  | 'localidadDeOrigenId'
  | 'localidadDeDestinoId'
  | 'parcelaDeDestinoId'
  | 'loteId'
  | 'clase'
  | 'estado'
  | 'guiaDeMovilizacion'
  | 'fechaDeLaGuia'
  | 'transportista'
  | 'placa'
  | 'observaciones'
  | 'cabezas'
  | 'anuladoEn'
  | 'anuladoPor'
  | 'motivoDeAnulacion',
  AnyPgColumn
>;

/** Las llaves compuestas con `empresa_id`: un traslado nunca cruza de empresa y el potrero es de la finca de destino. */
export const llavesDeTraslado = (t: Columnas) => [
  foreignKey({
    name: 'traslados_origen_fk',
    columns: [t.localidadDeOrigenId, t.empresaId],
    foreignColumns: [localidades.id, localidades.empresaId],
  }),
  foreignKey({
    name: 'traslados_destino_fk',
    columns: [t.localidadDeDestinoId, t.empresaId],
    foreignColumns: [localidades.id, localidades.empresaId],
  }),
  foreignKey({
    name: 'traslados_parcela_fk',
    columns: [t.parcelaDeDestinoId, t.empresaId, t.localidadDeDestinoId],
    foreignColumns: [parcelas.id, parcelas.empresaId, parcelas.localidadId],
  }),
  foreignKey({
    name: 'traslados_lote_fk',
    columns: [t.loteId, t.empresaId],
    foreignColumns: [lotes.id, lotes.empresaId],
  }),
];

/** Formas, listas y coherencia entre columnas (§5.9). */
export const reglasDeTraslado = (t: Columnas) => [
  check('traslados_clase_valida', sql`${t.clase} in (${enSql(CLASES_DE_TRASLADO)})`),
  check('traslados_estado_valido', sql`${t.estado} in (${enSql(ESTADOS_DE_TRASLADO)})`),
  check(
    'traslados_clase_segun_fincas',
    sql`(${t.clase} = 'interno') = (${t.localidadDeOrigenId} = ${t.localidadDeDestinoId})`,
  ),
  check('traslados_guia_solo_entre_fincas', sql`${t.guiaDeMovilizacion} is null or ${t.clase} = 'entre_fincas'`),
  check('traslados_fecha_de_la_guia_con_guia', sql`${t.fechaDeLaGuia} is null or ${t.guiaDeMovilizacion} is not null`),
  check('traslados_guia_largo', textoRecortado(t.guiaDeMovilizacion, 40)),
  check('traslados_transportista_largo', textoRecortado(t.transportista, 120)),
  check('traslados_placa_largo', textoRecortado(t.placa, 15)),
  check('traslados_observaciones_largo', textoRecortado(t.observaciones, 300)),
  check('traslados_cabezas_positivas', sql`${t.cabezas} > 0`),
  check(
    'traslados_anulacion_completa',
    sql`(${t.estado} = 'anulado') = (${t.anuladoEn} is not null) and (${t.anuladoEn} is not null) = (${t.anuladoPor} is not null) and (${t.anuladoPor} is not null) = (${t.motivoDeAnulacion} is not null)`,
  ),
  check(
    'traslados_motivo_de_anulacion_rango',
    sql`${t.motivoDeAnulacion} is null or char_length(${t.motivoDeAnulacion}) between 1 and 300`,
  ),
];

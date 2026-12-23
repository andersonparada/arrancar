import { sql } from 'drizzle-orm';
import { check, index, unique, uniqueIndex, type AnyPgColumn } from 'drizzle-orm/pg-core';
import { nombreNormalizado } from '../../../core/base-datos/nombre-normalizado.js';
import { enSql, textoRecortado } from '../../../core/base-datos/restricciones.js';
import {
  CLASES_DE_CUADRILLA,
  DOCUMENTOS_DE_COBRO,
  ESTADOS_DE_CUADRILLA,
} from '../../dominio/cuadrillas/datos-de-cuadrilla.js';

type Columnas = Record<
  | 'id'
  | 'empresaId'
  | 'nombre'
  | 'clase'
  | 'estado'
  | 'localidadId'
  | 'grupoDePagoId'
  | 'puestoId'
  | 'encargadoTrabajadorId'
  | 'conceptoDeUnidadesId'
  | 'unidad'
  | 'descripcionDelHecho'
  | 'contratistaTerceroId'
  | 'numeroPatronalDelContratista'
  | 'contratoEscrito'
  | 'mediosPropios'
  | 'empresaDirigeElTrabajo'
  | 'documentoDeCobro'
  | 'tarifaDiaria'
  | 'tarifaPorUnidad'
  | 'vigenteDesde'
  | 'vigenteHasta'
  | 'observaciones',
  AnyPgColumn
>;

export function indicesDeCuadrilla(t: Columnas) {
  return [
    unique('cuadrillas_id_empresa_unico').on(t.id, t.empresaId),
    unique('cuadrillas_id_clase_empresa_unico').on(t.id, t.clase, t.empresaId),
    uniqueIndex('cuadrillas_nombre_unico').on(t.empresaId, nombreNormalizado(t.nombre)),
    index('cuadrillas_estado_idx').on(t.empresaId, t.estado),
    index('cuadrillas_localidad_idx').on(t.localidadId),
    ...indicesParciales(t),
  ];
}

function indicesParciales(t: Columnas) {
  return [
    index('cuadrillas_grupo_idx')
      .on(t.grupoDePagoId)
      .where(sql`${t.grupoDePagoId} is not null`),
    index('cuadrillas_puesto_idx')
      .on(t.puestoId)
      .where(sql`${t.puestoId} is not null`),
    index('cuadrillas_encargado_idx')
      .on(t.encargadoTrabajadorId)
      .where(sql`${t.encargadoTrabajadorId} is not null`),
    index('cuadrillas_concepto_de_unidades_idx')
      .on(t.conceptoDeUnidadesId)
      .where(sql`${t.conceptoDeUnidadesId} is not null`),
    index('cuadrillas_contratista_idx')
      .on(t.contratistaTerceroId)
      .where(sql`${t.contratistaTerceroId} is not null`),
  ];
}

export function reglasDeCuadrilla(t: Columnas) {
  return [
    check(
      'cuadrillas_nombre_rango',
      sql`char_length(${t.nombre}) between 1 and 80 and ${t.nombre} = btrim(${t.nombre})`,
    ),
    check('cuadrillas_clase_valida', sql`${t.clase} in (${enSql(CLASES_DE_CUADRILLA)})`),
    check('cuadrillas_estado_valido', sql`${t.estado} in (${enSql(ESTADOS_DE_CUADRILLA)})`),
    check(
      'cuadrillas_datos_de_propia',
      sql`(${t.clase} = 'propia') = (${t.grupoDePagoId} is not null) and (${t.clase} = 'propia') = (${t.puestoId} is not null) and (${t.clase} = 'propia' or (${t.encargadoTrabajadorId} is null and ${t.conceptoDeUnidadesId} is null and ${t.descripcionDelHecho} is null)) and (${t.conceptoDeUnidadesId} is null or ${t.unidad} is not null)`,
    ),
    datosDeContratista(t),
    ...reglasDeValores(t),
  ];
}

const datosDeContratista = (t: Columnas) =>
  check(
    'cuadrillas_datos_de_contratista',
    sql`(${t.clase} = 'contratista') = (${t.contratistaTerceroId} is not null) and (${t.clase} = 'contratista') = (${t.contratoEscrito} is not null) and (${t.clase} = 'contratista') = (${t.mediosPropios} is not null) and (${t.clase} = 'contratista') = (${t.empresaDirigeElTrabajo} is not null) and (${t.clase} = 'contratista') = (${t.documentoDeCobro} is not null) and (${t.clase} = 'contratista' or (${t.numeroPatronalDelContratista} is null and ${t.tarifaDiaria} is null and ${t.tarifaPorUnidad} is null))`,
  );

function reglasDeValores(t: Columnas) {
  return [
    check(
      'cuadrillas_tarifas_validas',
      sql`(${t.tarifaDiaria} is null or ${t.tarifaDiaria} > 0) and (${t.tarifaPorUnidad} is null or (${t.tarifaPorUnidad} > 0 and ${t.unidad} is not null))`,
    ),
    check(
      'cuadrillas_numero_patronal_valido',
      sql`${t.numeroPatronalDelContratista} is null or ${t.numeroPatronalDelContratista} ~ '^[0-9]{1,12}$'`,
    ),
    check(
      'cuadrillas_documento_de_cobro_valido',
      sql`${t.documentoDeCobro} is null or ${t.documentoDeCobro} in (${enSql(DOCUMENTOS_DE_COBRO)})`,
    ),
    check(
      'cuadrillas_textos_validos',
      sql`${textoRecortado(t.unidad, 30)} and ${textoRecortado(t.observaciones, 300)} and (${t.descripcionDelHecho} is null or char_length(${t.descripcionDelHecho}) between 10 and 300)`,
    ),
    check('cuadrillas_vigencia_valida', sql`${t.vigenteHasta} is null or ${t.vigenteHasta} >= ${t.vigenteDesde}`),
    check('cuadrillas_cerrada_con_fin', sql`${t.estado} = 'abierta' or ${t.vigenteHasta} is not null`),
  ];
}

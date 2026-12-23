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
import { enSql, textoRecortado } from '../../../core/base-datos/restricciones.js';
import { nombreNormalizado } from '../../../core/base-datos/nombre-normalizado.js';
import { localidades } from '../../../empresas/infraestructura/persistencia/localidades.tablas.js';
import { CANTIDADES_PROPUESTAS, DESTINOS_DE_LABOR, FORMAS_DE_PAGO_DE_LABOR } from '../../dominio/datos-de-labor.js';
import { ACTIVIDADES_DE_SALARIO_MINIMO } from '../../dominio/salario-minimo.js';
import { conceptos } from './conceptos.tablas.js';

type Columnas<Nombre extends string> = Record<Nombre, AnyPgColumn>;

export const reglasDeLabor = (t: Columnas<'id' | 'empresaId' | 'nombre' | 'destinoDelCosto' | 'actividad'>) => [
  unique('labores_id_empresa_unico').on(t.id, t.empresaId),
  uniqueIndex('labores_nombre_unico').on(t.empresaId, nombreNormalizado(t.nombre)),
  check('labores_nombre_valido', sql`char_length(${t.nombre}) between 1 and 60 and ${t.nombre} = btrim(${t.nombre})`),
  check(
    'labores_destino_valido',
    sql`${t.destinoDelCosto} is null or ${t.destinoDelCosto} in (${enSql(DESTINOS_DE_LABOR)})`,
  ),
  check(
    'labores_actividad_valida',
    sql`${t.actividad} is null or ${t.actividad} in (${enSql(ACTIVIDADES_DE_SALARIO_MINIMO)})`,
  ),
];

type ColumnasDeForma = Columnas<
  | 'id'
  | 'empresaId'
  | 'laborId'
  | 'variante'
  | 'forma'
  | 'unidad'
  | 'medida'
  | 'usaJornalDeLaPersona'
  | 'seSumaAlDia'
  | 'cantidadPropuesta'
  | 'm2PorUnidad'
  | 'conceptoId'
  | 'predeterminada'
  | 'activo'
>;

const llavesDeForma = <Labores extends Columnas<'id' | 'empresaId'>>(t: ColumnasDeForma, labores: Labores) => [
  unique('formas_de_labor_id_empresa_unico').on(t.id, t.empresaId),
  foreignKey({
    name: 'formas_de_labor_labor_fk',
    columns: [t.laborId, t.empresaId],
    foreignColumns: [labores.id, labores.empresaId],
  }),
  foreignKey({
    name: 'formas_de_labor_concepto_fk',
    columns: [t.conceptoId, t.empresaId],
    foreignColumns: [conceptos.id, conceptos.empresaId],
  }),
  index('formas_de_labor_labor_idx').on(t.laborId),
  index('formas_de_labor_concepto_idx').on(t.conceptoId),
];

const unicosDeForma = (t: ColumnasDeForma) => [
  uniqueIndex('formas_de_labor_unica').on(
    t.empresaId,
    t.laborId,
    t.forma,
    sql`core.nombre_normalizado(coalesce(${t.variante}, ''))`,
    sql`core.nombre_normalizado(coalesce(${t.unidad}, ''))`,
  ),
  uniqueIndex('formas_de_labor_predeterminada_unica')
    .on(t.laborId)
    .where(sql`${t.predeterminada} and ${t.activo}`),
];

const reglasSegunLaForma = (t: ColumnasDeForma) => [
  check('formas_de_labor_unidad_segun_forma', sql`(${t.forma} = 'destajo') = (${t.unidad} is not null)`),
  check('formas_de_labor_jornal_segun_forma', sql`${t.forma} <> 'destajo' or not ${t.usaJornalDeLaPersona}`),
  check('formas_de_labor_suma_segun_forma', sql`${t.forma} = 'destajo' or not ${t.seSumaAlDia}`),
  check('formas_de_labor_cantidad_segun_forma', sql`${t.forma} = 'destajo' or ${t.cantidadPropuesta} = 'por_persona'`),
];

export const reglasDeForma = <Labores extends Columnas<'id' | 'empresaId'>>(t: ColumnasDeForma, labores: Labores) => [
  ...llavesDeForma(t, labores),
  ...unicosDeForma(t),
  check('formas_de_labor_forma_valida', sql`${t.forma} in (${enSql(FORMAS_DE_PAGO_DE_LABOR)})`),
  check('formas_de_labor_cantidad_valida', sql`${t.cantidadPropuesta} in (${enSql(CANTIDADES_PROPUESTAS)})`),
  check('formas_de_labor_variante_valida', textoRecortado(t.variante, 40)),
  check('formas_de_labor_unidad_valida', textoRecortado(t.unidad, 30)),
  check('formas_de_labor_medida_valida', textoRecortado(t.medida, 60)),
  check('formas_de_labor_area_valida', sql`${t.m2PorUnidad} is null or ${t.m2PorUnidad} > 0`),
  ...reglasSegunLaForma(t),
];

type ColumnasDePrecio = { vigenteDesde: ExtraConfigColumn } & Columnas<
  | 'id'
  | 'empresaId'
  | 'formaDeLaborId'
  | 'localidadId'
  | 'precio'
  | 'motivo'
  | 'estado'
  | 'anuladoEn'
  | 'anuladoPor'
  | 'motivoDeAnulacion'
>;

const llavesDePrecio = <Formas extends Columnas<'id' | 'empresaId'>>(t: ColumnasDePrecio, formas: Formas) => [
  unique('precios_de_labor_id_empresa_unico').on(t.id, t.empresaId),
  foreignKey({
    name: 'precios_de_labor_forma_fk',
    columns: [t.formaDeLaborId, t.empresaId],
    foreignColumns: [formas.id, formas.empresaId],
  }),
  foreignKey({
    name: 'precios_de_labor_localidad_fk',
    columns: [t.localidadId, t.empresaId],
    foreignColumns: [localidades.id, localidades.empresaId],
  }),
  uniqueIndex('precios_de_labor_vigencia_unica')
    .on(
      t.empresaId,
      t.formaDeLaborId,
      sql`coalesce(${t.localidadId}, '00000000-0000-0000-0000-000000000000'::uuid)`,
      t.vigenteDesde,
    )
    .where(sql`${t.estado} = 'vigente'`),
  index('precios_de_labor_forma_idx').on(t.formaDeLaborId, t.vigenteDesde.desc()),
];

export const reglasDePrecio = <Formas extends Columnas<'id' | 'empresaId'>>(t: ColumnasDePrecio, formas: Formas) => [
  ...llavesDePrecio(t, formas),
  check('precios_de_labor_precio_valido', sql`${t.precio} > 0`),
  check('precios_de_labor_motivo_valido', sql`${t.motivo} is null or char_length(${t.motivo}) between 10 and 300`),
  check('precios_de_labor_estado_valido', sql`${t.estado} in ('vigente', 'anulado')`),
  check(
    'precios_de_labor_anulacion_completa',
    sql`(${t.estado} = 'anulado') = (${t.anuladoEn} is not null) and (${t.anuladoEn} is not null) = (${t.anuladoPor} is not null) and (${t.anuladoPor} is not null) = (${t.motivoDeAnulacion} is not null)`,
  ),
  check(
    'precios_de_labor_motivo_de_anulacion_rango',
    sql`${t.motivoDeAnulacion} is null or char_length(${t.motivoDeAnulacion}) between 1 and 300`,
  ),
];

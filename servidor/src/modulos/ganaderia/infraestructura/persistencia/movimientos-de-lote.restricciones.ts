import { sql } from 'drizzle-orm';
import { check, foreignKey, index, unique, uniqueIndex, type AnyPgColumn } from 'drizzle-orm/pg-core';
import { politicaPorPadreConAlcance } from '../../../core/base-datos/alcance.js';
import { politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { enSql, textoRecortado } from '../../../core/base-datos/restricciones.js';
import { localidades } from '../../../empresas/infraestructura/persistencia/localidades.tablas.js';
import { TODAS_LAS_CATEGORIAS } from '../../dominio/categorias.js';
import { TIPOS_DE_MOVIMIENTO } from '../../dominio/movimiento-de-lote.js';
import { ESTADOS_DE_REGISTRO } from '../../dominio/tipos-de-salida.js';
import { bajas } from './bajas.tablas.js';
import { compras } from './compras.tablas.js';
import { conteos } from './conteos.tablas.js';
import { lotes } from './lotes.tablas.js';
import { partos } from './partos.tablas.js';
import { productosSanitarios } from './productos-sanitarios.tablas.js';
import { traslados } from './traslados.tablas.js';

/** Las columnas de `movimientos_de_lote` que usan sus restricciones. */
type Columnas = Record<
  | 'id'
  | 'empresaId'
  | 'loteId'
  | 'localidadId'
  | 'fecha'
  | 'tipo'
  | 'categoria'
  | 'cabezas'
  | 'pesoTotalKg'
  | 'compraId'
  | 'bajaId'
  | 'trasladoId'
  | 'partoId'
  | 'conteoId'
  | 'parId'
  | 'retiroDeCarneHasta'
  | 'retiroProductoId'
  | 'retiroDeHuevosHasta'
  | 'retiroDeHuevosProductoId'
  | 'detalle'
  | 'claveDeCaptura'
  | 'renglon'
  | 'estado'
  | 'anuladoEn'
  | 'anuladoPor'
  | 'motivoDeAnulacion',
  AnyPgColumn
>;

/** Las llaves compuestas con `empresa_id`: un movimiento nunca cruza de empresa. La del lote no borra en cascada. */
const llavesDeDocumentos = (t: Columnas) => [
  foreignKey({
    name: 'movimientos_de_lote_compra_fk',
    columns: [t.compraId, t.empresaId],
    foreignColumns: [compras.id, compras.empresaId],
  }),
  foreignKey({
    name: 'movimientos_de_lote_baja_fk',
    columns: [t.bajaId, t.empresaId],
    foreignColumns: [bajas.id, bajas.empresaId],
  }),
  foreignKey({
    name: 'movimientos_de_lote_traslado_fk',
    columns: [t.trasladoId, t.empresaId],
    foreignColumns: [traslados.id, traslados.empresaId],
  }),
];

const llavesDeOrigen = (t: Columnas) => [
  foreignKey({
    name: 'movimientos_de_lote_parto_fk',
    columns: [t.partoId, t.empresaId],
    foreignColumns: [partos.id, partos.empresaId],
  }),
  foreignKey({
    name: 'movimientos_de_lote_conteo_fk',
    columns: [t.conteoId, t.empresaId],
    foreignColumns: [conteos.id, conteos.empresaId],
  }),
];

const llaveDelRetiroDeHuevos = (t: Columnas) =>
  foreignKey({
    name: 'movimientos_de_lote_producto_de_huevos_fk',
    columns: [t.retiroDeHuevosProductoId, t.empresaId],
    foreignColumns: [productosSanitarios.id, productosSanitarios.empresaId],
  });

export const llavesYSeguridadDeMovimiento = (t: Columnas) => [
  unique('movimientos_de_lote_id_empresa_unico').on(t.id, t.empresaId),
  foreignKey({
    name: 'movimientos_de_lote_lote_fk',
    columns: [t.loteId, t.empresaId],
    foreignColumns: [lotes.id, lotes.empresaId],
  }),
  foreignKey({
    name: 'movimientos_de_lote_localidad_fk',
    columns: [t.localidadId, t.empresaId],
    foreignColumns: [localidades.id, localidades.empresaId],
  }),
  foreignKey({
    name: 'movimientos_de_lote_producto_fk',
    columns: [t.retiroProductoId, t.empresaId],
    foreignColumns: [productosSanitarios.id, productosSanitarios.empresaId],
  }),
  llaveDelRetiroDeHuevos(t),
  ...llavesDeDocumentos(t),
  ...llavesDeOrigen(t),
  politicaPorEmpresa(),
  politicaPorPadreConAlcance({ padre: 'ganaderia.lotes', hija: 'movimientos_de_lote', columna: 'lote_id' }),
];

const indicesDeEnlaces = (t: Columnas) => [
  uniqueIndex('movimientos_de_lote_baja_unica')
    .on(t.bajaId)
    .where(sql`${t.bajaId} is not null`),
  index('movimientos_de_lote_compra_idx')
    .on(t.compraId)
    .where(sql`${t.compraId} is not null`),
  index('movimientos_de_lote_traslado_idx')
    .on(t.trasladoId)
    .where(sql`${t.trasladoId} is not null`),
  index('movimientos_de_lote_par_idx')
    .on(t.parId)
    .where(sql`${t.parId} is not null`),
  index('movimientos_de_lote_conteo_idx')
    .on(t.conteoId)
    .where(sql`${t.conteoId} is not null`),
  index('movimientos_de_lote_parto_idx')
    .on(t.partoId)
    .where(sql`${t.partoId} is not null`),
  uniqueIndex('movimientos_de_lote_nacimiento_de_parto_unico')
    .on(t.partoId)
    .where(sql`${t.partoId} is not null and ${t.tipo} = 'nacimiento' and ${t.estado} = 'vigente'`),
];

const indicesDelRetiroDeHuevos = (t: Columnas) => [
  index('movimientos_de_lote_retiro_de_huevos_idx')
    .on(t.loteId, t.fecha)
    .where(sql`${t.retiroDeHuevosHasta} is not null and ${t.estado} = 'vigente'`),
  index('movimientos_de_lote_producto_de_huevos_idx')
    .on(t.retiroDeHuevosProductoId)
    .where(sql`${t.retiroDeHuevosProductoId} is not null`),
];

export const indicesDeMovimiento = (t: Columnas) => [
  index('movimientos_de_lote_saldo_idx')
    .on(t.loteId, t.categoria, t.fecha)
    .where(sql`${t.estado} = 'vigente'`),
  index('movimientos_de_lote_fecha_idx')
    .on(t.empresaId, t.fecha)
    .where(sql`${t.estado} = 'vigente'`),
  index('movimientos_de_lote_localidad_idx').on(t.localidadId),
  index('movimientos_de_lote_producto_idx')
    .on(t.retiroProductoId)
    .where(sql`${t.retiroProductoId} is not null`),
  uniqueIndex('movimientos_de_lote_clave_unica')
    .on(t.empresaId, t.claveDeCaptura, t.renglon)
    .where(sql`${t.claveDeCaptura} is not null`),
  ...indicesDelRetiroDeHuevos(t),
  ...indicesDeEnlaces(t),
];

const reglasDeEnlaces = (t: Columnas) => [
  check('movimientos_de_lote_compra_segun_tipo', sql`(${t.tipo} = 'compra') = (${t.compraId} is not null)`),
  check('movimientos_de_lote_baja_segun_tipo', sql`(${t.tipo} = 'baja') = (${t.bajaId} is not null)`),
  check(
    'movimientos_de_lote_traslado_segun_tipo',
    sql`(${t.tipo} in ('traslado_salida', 'traslado_entrada')) = (${t.trasladoId} is not null)`,
  ),
  check(
    'movimientos_de_lote_par_segun_tipo',
    sql`(${t.tipo} in ('paso_salida', 'paso_entrada', 'traslado_salida', 'traslado_entrada')) = (${t.parId} is not null)`,
  ),
  check(
    'movimientos_de_lote_parto_segun_tipo',
    sql`${t.partoId} is null or ${t.tipo} in ('nacimiento', 'paso_salida', 'paso_entrada')`,
  ),
  check(
    'movimientos_de_lote_retiro',
    sql`(${t.retiroDeCarneHasta} is null) = (${t.retiroProductoId} is null) and (${t.retiroDeCarneHasta} is null or ${t.tipo} in ('paso_entrada', 'traslado_entrada'))`,
  ),
];

const reglaDelRetiroDeHuevos = (t: Columnas) =>
  check(
    'movimientos_de_lote_retiro_de_huevos',
    sql`(${t.retiroDeHuevosHasta} is null) = (${t.retiroDeHuevosProductoId} is null) and (${t.retiroDeHuevosHasta} is null or ${t.tipo} in ('paso_entrada', 'traslado_entrada'))`,
  );

export const reglasDeMovimiento = (t: Columnas) => [
  check('movimientos_de_lote_tipo_valido', sql`${t.tipo} in (${enSql(TIPOS_DE_MOVIMIENTO)})`),
  check('movimientos_de_lote_categoria_valida', sql`${t.categoria} in (${enSql(TODAS_LAS_CATEGORIAS)})`),
  check('movimientos_de_lote_cabezas_rango', sql`${t.cabezas} between 1 and 1000000`),
  check('movimientos_de_lote_peso_positivo', sql`${t.pesoTotalKg} is null or ${t.pesoTotalKg} > 0`),
  check('movimientos_de_lote_detalle_largo', textoRecortado(t.detalle, 300)),
  check('movimientos_de_lote_otra_alta_con_detalle', sql`${t.tipo} <> 'otra_alta' or ${t.detalle} is not null`),
  ...reglasDeEnlaces(t),
  reglaDelRetiroDeHuevos(t),
  check('movimientos_de_lote_estado_valido', sql`${t.estado} in (${enSql(ESTADOS_DE_REGISTRO)})`),
  check(
    'movimientos_de_lote_anulacion_completa',
    sql`(${t.estado} = 'anulado') = (${t.anuladoEn} is not null) and (${t.anuladoEn} is not null) = (${t.anuladoPor} is not null) and (${t.anuladoPor} is not null) = (${t.motivoDeAnulacion} is not null)`,
  ),
  check(
    'movimientos_de_lote_motivo_de_anulacion_rango',
    sql`${t.motivoDeAnulacion} is null or char_length(${t.motivoDeAnulacion}) between 1 and 300`,
  ),
];

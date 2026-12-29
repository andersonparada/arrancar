import { sql } from 'drizzle-orm';
import { check, foreignKey, type AnyPgColumn } from 'drizzle-orm/pg-core';
import { enSql, textoRecortado } from '../../../core/base-datos/restricciones.js';
import { localidades } from '../../../empresas/infraestructura/persistencia/localidades.tablas.js';
import { ESTADOS_DE_REGISTRO, MODULOS_DE_DOCUMENTO_DE_VENTA } from '../../dominio/tipos-de-salida.js';

/** Las columnas de `ventas` que usan sus restricciones (la tabla se pasa a sí misma). */
type Columnas = Record<
  | 'empresaId'
  | 'localidadId'
  | 'cliente'
  | 'cabezas'
  | 'pesoTotalKg'
  | 'precioPorKg'
  | 'precioTotal'
  | 'moneda'
  | 'guiaDeMovilizacion'
  | 'fechaDeLaGuia'
  | 'moduloDelDocumento'
  | 'documentoDeVentaId'
  | 'facturaDelDocumentoId'
  | 'ligadaEn'
  | 'ligadaPor'
  | 'estado'
  | 'anuladoEn'
  | 'anuladoPor'
  | 'motivoDeAnulacion'
  | 'observaciones',
  AnyPgColumn
>;

/** La finca de origen: la llave lleva la empresa, así una venta nunca cruza de empresa. */
export const llavesDeVenta = (t: Columnas) => [
  foreignKey({
    name: 'ventas_localidad_fk',
    columns: [t.localidadId, t.empresaId],
    foreignColumns: [localidades.id, localidades.empresaId],
  }),
];

const reglasDelDocumento = (t: Columnas) => [
  check(
    'ventas_modulo_del_documento_valido',
    sql`${t.moduloDelDocumento} is null or ${t.moduloDelDocumento} in (${enSql(MODULOS_DE_DOCUMENTO_DE_VENTA)})`,
  ),
  check(
    'ventas_documento_con_modulo',
    sql`(${t.moduloDelDocumento} is null) = (${t.documentoDeVentaId} is null) and (${t.documentoDeVentaId} is null) = (${t.ligadaEn} is null) and (${t.ligadaEn} is null) = (${t.ligadaPor} is null)`,
  ),
  check('ventas_factura_con_documento', sql`${t.facturaDelDocumentoId} is null or ${t.documentoDeVentaId} is not null`),
];

/** Formas, listas y coherencia entre columnas (§5.16). */
export const reglasDeVenta = (t: Columnas) => [
  ...reglasDelDocumento(t),
  check('ventas_estado_valido', sql`${t.estado} in (${enSql(ESTADOS_DE_REGISTRO)})`),
  check('ventas_cabezas_positivas', sql`${t.cabezas} > 0`),
  check('ventas_peso_positivo', sql`${t.pesoTotalKg} is null or ${t.pesoTotalKg} > 0`),
  check('ventas_precio_por_kg_positivo', sql`${t.precioPorKg} is null or ${t.precioPorKg} > 0`),
  check('ventas_precio_positivo', sql`${t.precioTotal} is null or ${t.precioTotal} > 0`),
  check(
    'ventas_moneda_con_precio',
    sql`(${t.moneda} is null) = (${t.precioTotal} is null and ${t.precioPorKg} is null)`,
  ),
  check('ventas_cliente_largo', sql`char_length(${t.cliente}) between 1 and 150`),
  check('ventas_guia_largo', textoRecortado(t.guiaDeMovilizacion, 40)),
  check('ventas_fecha_de_la_guia_con_guia', sql`${t.fechaDeLaGuia} is null or ${t.guiaDeMovilizacion} is not null`),
  check('ventas_observaciones_largo', textoRecortado(t.observaciones, 300)),
  check(
    'ventas_anulacion_completa',
    sql`(${t.estado} = 'anulado') = (${t.anuladoEn} is not null) and (${t.anuladoEn} is not null) = (${t.anuladoPor} is not null) and (${t.anuladoPor} is not null) = (${t.motivoDeAnulacion} is not null)`,
  ),
  check(
    'ventas_motivo_de_anulacion_rango',
    sql`${t.motivoDeAnulacion} is null or char_length(${t.motivoDeAnulacion}) between 1 and 300`,
  ),
];

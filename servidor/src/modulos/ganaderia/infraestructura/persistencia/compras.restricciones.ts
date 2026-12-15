import { sql } from 'drizzle-orm';
import { check, foreignKey, type AnyPgColumn } from 'drizzle-orm/pg-core';
import { enSql, textoRecortado } from '../../../core/base-datos/restricciones.js';
import { localidades } from '../../../empresas/infraestructura/persistencia/localidades.tablas.js';
import { ESTADOS_DE_REGISTRO } from '../../dominio/tipos-de-salida.js';

/** Las columnas de `compras` que usan sus restricciones (la tabla se pasa a sí misma). */
type Columnas = Record<
  | 'empresaId'
  | 'localidadId'
  | 'fecha'
  | 'proveedor'
  | 'cabezas'
  | 'pesoTotalKg'
  | 'precioTotal'
  | 'moneda'
  | 'precioIncluyeIva'
  | 'guiaDeMovilizacion'
  | 'fechaDeLaGuia'
  | 'estado'
  | 'anuladoEn'
  | 'anuladoPor'
  | 'motivoDeAnulacion'
  | 'observaciones',
  AnyPgColumn
>;

/** La finca que recibe: la llave lleva la empresa, así una compra nunca cruza de empresa. */
export const llavesDeCompra = (t: Columnas) => [
  foreignKey({
    name: 'compras_localidad_fk',
    columns: [t.localidadId, t.empresaId],
    foreignColumns: [localidades.id, localidades.empresaId],
  }),
];

/** Formas, listas y coherencia entre columnas (§5.15). */
export const reglasDeCompra = (t: Columnas) => [
  check('compras_estado_valido', sql`${t.estado} in (${enSql(ESTADOS_DE_REGISTRO)})`),
  check('compras_cabezas_positivas', sql`${t.cabezas} > 0`),
  check('compras_peso_positivo', sql`${t.pesoTotalKg} is null or ${t.pesoTotalKg} > 0`),
  check('compras_precio_positivo', sql`${t.precioTotal} is null or ${t.precioTotal} > 0`),
  check(
    'compras_precio_con_moneda_e_iva',
    sql`(${t.precioTotal} is null) = (${t.moneda} is null) and (${t.precioTotal} is null) = (${t.precioIncluyeIva} is null)`,
  ),
  check('compras_proveedor_largo', sql`char_length(${t.proveedor}) between 1 and 150`),
  check('compras_guia_largo', textoRecortado(t.guiaDeMovilizacion, 40)),
  check('compras_fecha_de_la_guia_con_guia', sql`${t.fechaDeLaGuia} is null or ${t.guiaDeMovilizacion} is not null`),
  check('compras_observaciones_largo', textoRecortado(t.observaciones, 300)),
  check(
    'compras_anulacion_completa',
    sql`(${t.estado} = 'anulado') = (${t.anuladoEn} is not null) and (${t.anuladoEn} is not null) = (${t.anuladoPor} is not null) and (${t.anuladoPor} is not null) = (${t.motivoDeAnulacion} is not null)`,
  ),
  check(
    'compras_motivo_de_anulacion_rango',
    sql`${t.motivoDeAnulacion} is null or char_length(${t.motivoDeAnulacion}) between 1 and 300`,
  ),
];

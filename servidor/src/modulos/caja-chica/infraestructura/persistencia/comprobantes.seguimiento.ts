import { sql } from 'drizzle-orm';
import { check, type AnyPgColumn } from 'drizzle-orm/pg-core';
import { textoRecortado } from '../../../core/base-datos/restricciones.js';

/** Lo que se guarda: «en disputa» se calcula al leer, desde la disputa abierta del libro (CC-12). */
export type SituacionDelDocumento = 'por_resolver' | 'resuelto';
export type SalidaDelDocumento = 'reemplazo' | 'devolucion' | 'cobro' | 'sin_recuperacion';
export type DestinoDeLaSalida = 'proveedor' | 'custodio';

/** Las columnas de `comprobantes` que usan estos checks. */
type T = Record<
  | 'motivoDocumentoAnulado'
  | 'situacionDelDocumento'
  | 'salidaDelDocumento'
  | 'documentoAnuladoId'
  | 'motivoDeLaResolucion'
  | 'montoDeLaSalida'
  | 'destinoDeLaSalida'
  | 'documentoDeCompraId',
  AnyPgColumn
>;

/** La situación existe solo con el motivo de la anulación; «resuelto» trae su salida y su motivo. */
const restriccionesDeLaSituacion = (t: T) => [
  check('comprobantes_situacion_del_documento_valida', sql`${t.situacionDelDocumento} in ('por_resolver', 'resuelto')`),
  check(
    'comprobantes_situacion_con_documento_anulado',
    sql`(${t.motivoDocumentoAnulado} is null) = (${t.situacionDelDocumento} is null)`,
  ),
  check(
    'comprobantes_salida_valida',
    sql`${t.salidaDelDocumento} in ('reemplazo', 'devolucion', 'cobro', 'sin_recuperacion')`,
  ),
  check(
    'comprobantes_salida_solo_resuelto',
    sql`coalesce(${t.situacionDelDocumento} = 'resuelto', false) = (${t.salidaDelDocumento} is not null)`,
  ),
  check(
    'comprobantes_resolucion_con_motivo',
    sql`coalesce(${t.situacionDelDocumento} = 'resuelto', false) = (${t.motivoDeLaResolucion} is not null)`,
  ),
  check('comprobantes_motivo_de_la_resolucion_rango', textoRecortado(t.motivoDeLaResolucion, 300)),
];

/** El reemplazo guarda la factura anulada; la devolución y el cobro, su monto y su destino. */
const restriccionesDeLaSalida = (t: T) => [
  check(
    'comprobantes_reemplazo_con_anulado',
    sql`coalesce(${t.salidaDelDocumento} = 'reemplazo', false) = (${t.documentoAnuladoId} is not null)`,
  ),
  check(
    'comprobantes_monto_y_destino_de_la_salida',
    sql`coalesce(${t.salidaDelDocumento} in ('devolucion', 'cobro'), false) = (${t.montoDeLaSalida} is not null)
      and (${t.montoDeLaSalida} is not null) = (${t.destinoDeLaSalida} is not null)
      and (${t.montoDeLaSalida} is null or ${t.montoDeLaSalida} > 0)
      and (${t.destinoDeLaSalida} is null or ${t.destinoDeLaSalida} in ('proveedor', 'custodio'))`,
  ),
];

/**
 * El seguimiento de un documento que su emisor anuló (dictamen del 2026-11-24): situación y salida (la disputa vive en el libro).
 */
export const restriccionesDelSeguimiento = (t: T) => [...restriccionesDeLaSituacion(t), ...restriccionesDeLaSalida(t)];

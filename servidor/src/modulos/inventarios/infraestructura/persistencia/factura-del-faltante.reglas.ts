import { sql } from 'drizzle-orm';
import { check, index, type AnyPgColumn } from 'drizzle-orm/pg-core';
import { CAUSAS_EXCEPTUADAS } from '../../dominio/ajuste.js';
import { RAZONES_SIN_FACTURA, RESOLUCIONES_DE_FACTURA } from '../../dominio/factura-del-faltante.js';
import { enSql, largo } from './ajustes.reglas.js';

type Columnas = Record<
  | 'empresaId'
  | 'ajusteId'
  | 'cantidad'
  | 'causa'
  | 'movimientoId'
  | 'conSoporte'
  | 'soporteNumero'
  | 'soporteArchivoId'
  | 'soporteFecha'
  | 'requiereFactura'
  | 'ivaPorConfirmar'
  | 'facturaResolucion'
  | 'serieFel'
  | 'numeroFel'
  | 'autorizacionFel'
  | 'sinFacturaPor'
  | 'motivoSinFactura'
  | 'facturaResueltaEn'
  | 'facturaResueltaPor'
  | 'origenConSoporte',
  AnyPgColumn
>;

const nombre = (sufijo: string) => `lineas_de_ajuste_${sufijo}`;

/** El soporte de un faltante aprobado siempre dice si lo tiene, y lo que dice concuerda con sus datos. */
const reglasDelSoporte = (t: Columnas) => [
  check(
    nombre('soporte_al_aprobar'),
    sql`${t.movimientoId} is null or ${t.cantidad} > 0 or ${t.conSoporte} is not null`,
  ),
  check(
    nombre('soporte_segun_sus_datos'),
    sql`${t.conSoporte} is null or ${t.conSoporte} = (${t.soporteNumero} is not null and ${t.soporteArchivoId} is not null)`,
  ),
  check(
    nombre('soporte_fecha'),
    sql`${t.soporteFecha} is null or (${t.cantidad} < 0 and ${t.soporteNumero} is not null)`,
  ),
  check(nombre('origen_con_soporte'), sql`${t.origenConSoporte} is null or ${t.causa} = 'error_de_registro'`),
];

/** La marca y la respuesta: los `coalesce` y el `is true` evitan que una condición nula se dé por cumplida. */
const reglasDeLaRespuesta = (t: Columnas) => [
  check(nombre('marca_solo_faltante'), sql`not ${t.requiereFactura} or ${t.cantidad} < 0`),
  check(
    nombre('factura_resolucion'),
    sql`${t.facturaResolucion} is null or (${t.requiereFactura} and ${t.facturaResolucion} in (${enSql(RESOLUCIONES_DE_FACTURA)}))`,
  ),
  check(
    nombre('factura_anotada'),
    sql`coalesce(${t.facturaResolucion} = 'facturado', false) = (${t.numeroFel} is not null) and (${t.numeroFel} is null) = (${t.autorizacionFel} is null) and (${t.serieFel} is null or ${t.numeroFel} is not null)`,
  ),
  check(
    nombre('factura_resuelta'),
    sql`(${t.facturaResolucion} is null) = (${t.facturaResueltaEn} is null) and (${t.facturaResueltaEn} is null) = (${t.facturaResueltaPor} is null)`,
  ),
];

const reglasDeNoFacturar = (t: Columnas) => [
  check(
    nombre('sin_factura_con_motivo'),
    sql`coalesce(${t.facturaResolucion} = 'no_se_factura', false) = (${t.sinFacturaPor} is not null) and (${t.sinFacturaPor} is null) = (${t.motivoSinFactura} is null)`,
  ),
  check(
    nombre('sin_factura_admitida'),
    sql`${t.sinFacturaPor} is null or ${t.sinFacturaPor} in (${enSql(RAZONES_SIN_FACTURA.filter((r) => r !== 'causa_exceptuada'))}) or (${t.sinFacturaPor} = 'causa_exceptuada' and ${t.causa} in (${enSql(CAUSAS_EXCEPTUADAS)}) and ${t.conSoporte} is true)`,
  ),
  check(nombre('serie_fel_largo'), sql`${largo(t.serieFel, 60)}`),
  check(nombre('numero_fel_largo'), sql`${largo(t.numeroFel, 60)}`),
  check(nombre('motivo_sin_factura_largo'), sql`${largo(t.motivoSinFactura, 300)}`),
];

/** Las restricciones del soporte y la factura del faltante (INV-SF) y el índice de lo que falta por responder. */
export function reglasDeFacturaDelFaltante(t: Columnas) {
  return [
    ...reglasDelSoporte(t),
    ...reglasDeLaRespuesta(t),
    ...reglasDeNoFacturar(t),
    check(
      nombre('iva_por_confirmar_solo_merma'),
      sql`not ${t.ivaPorConfirmar} or (${t.causa} = 'merma_normal' and not ${t.requiereFactura})`,
    ),
    index(nombre('iva_por_confirmar_idx'))
      .on(t.empresaId, t.ajusteId)
      .where(sql`${t.ivaPorConfirmar} and ${t.conSoporte} is not true`),
    index(nombre('por_facturar_idx'))
      .on(t.empresaId, t.ajusteId)
      .where(sql`${t.requiereFactura} and (${t.facturaResolucion} is null or ${t.sinFacturaPor} = 'sin_costo')`),
  ];
}

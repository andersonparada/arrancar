import { sql } from 'drizzle-orm';
import { check, type AnyPgColumn } from 'drizzle-orm/pg-core';

type Columnas = Record<
  | 'operacion'
  | 'clase'
  | 'recursoDueno'
  | 'documentoDuenoId'
  | 'tipoDte'
  | 'estado'
  | 'motivoDeRevision'
  | 'tomaId'
  | 'tomadaHasta'
  | 'codigoDeRechazo'
  | 'motivoDeRechazo'
  | 'autorizacion'
  | 'serie'
  | 'numero'
  | 'certificadoEn'
  | 'nombreDelCertificador'
  | 'xmlArchivoId'
  | 'captura'
  | 'aceptacion'
  | 'sustituidaEn'
  | 'rechazoResuelto'
  | 'sustitutaExterna'
  | 'solicitudAnuladaId'
  | 'numeroDeAcceso'
  | 'mesDeclaradoMotivo'
  | 'mesDeclaradoPor',
  AnyPgColumn
>;

function reglasDelPedido(t: Columnas) {
  return [
    check('solicitudes_operacion', sql`${t.operacion} in ('emitir', 'anular')`),
    check('solicitudes_clase', sql`${t.clase} in ('documento', 'prueba')`),
    check('solicitudes_tipo_dte', sql`${t.tipoDte} ~ '^[A-Z]{3,4}$'`),
    check('solicitudes_dueno', sql`(${t.clase} = 'prueba') = (${t.recursoDueno} is null)`),
    check('solicitudes_dueno_completo', sql`(${t.recursoDueno} is null) = (${t.documentoDuenoId} is null)`),
    check('solicitudes_anulacion', sql`(${t.operacion} = 'anular') = (${t.solicitudAnuladaId} is not null)`),
  ];
}

function reglasDelEstado(t: Columnas) {
  return [
    check(
      'solicitudes_estado',
      sql`${t.estado} in ('pendiente', 'enviando', 'incierta', 'recibida', 'en_revision', 'certificada', 'rechazada', 'cancelada')`,
    ),
    check('solicitudes_motivo_de_revision', sql`${t.motivoDeRevision} in ('sin_respuesta', 'no_coincide', 'ilegible')`),
    check('solicitudes_revision_con_motivo', sql`(${t.estado} = 'en_revision') = (${t.motivoDeRevision} is not null)`),
    check(
      'solicitudes_mes_declarado_completo',
      sql`(${t.mesDeclaradoMotivo} is null) = (${t.mesDeclaradoPor} is null) and char_length(${t.mesDeclaradoMotivo}) between 1 and 300`,
    ),
    check('solicitudes_toma_completa', sql`(${t.tomaId} is null) = (${t.tomadaHasta} is null)`),
    check(
      'solicitudes_rechazo_corto',
      sql`char_length(${t.codigoDeRechazo}) <= 1000 and char_length(${t.motivoDeRechazo}) <= 1000`,
    ),
  ];
}

function reglasDeLoCertificado(t: Columnas) {
  return [
    check(
      'solicitudes_certificada_completa',
      sql`${t.estado} <> 'certificada' or ${t.operacion} <> 'emitir' or (${t.autorizacion} is not null and ${t.serie} is not null and ${t.numero} is not null and ${t.certificadoEn} is not null and ${t.nombreDelCertificador} is not null and ${t.xmlArchivoId} is not null)`,
    ),
    /** Con autorización ya no hay camino de vuelta a enviar (H4). */
    check(
      'solicitudes_autorizada_no_se_reenvia',
      sql`${t.operacion} <> 'emitir' or ${t.autorizacion} is null or ${t.estado} in ('recibida', 'en_revision', 'certificada')`,
    ),
    check('solicitudes_captura', sql`${t.captura} in ('automatica', 'manual')`),
    check('solicitudes_aceptacion', sql`${t.aceptacion} in ('sin_confirmar', 'aceptada', 'rechazada')`),
    check('solicitudes_sustituida', sql`${t.sustituidaEn} is null or ${t.aceptacion} is not distinct from 'rechazada'`),
    check(
      'solicitudes_rechazo_resuelto',
      sql`${t.rechazoResuelto} is null or (${t.aceptacion} is not distinct from 'rechazada'
        and ${t.rechazoResuelto} in ('sustituida_fuera', 'venta_anulada', 'cierre_con_motivo', 'nota_decidida'))`,
    ),
    check(
      'solicitudes_sustituta_externa',
      sql`(${t.sustitutaExterna} is not null) = (${t.rechazoResuelto} is not distinct from 'sustituida_fuera')`,
    ),
    check('solicitudes_numero_de_acceso', sql`${t.numeroDeAcceso} between 100000000 and 999999999`),
  ];
}

export const reglasDeLaSolicitud = (t: Columnas) => [
  ...reglasDelPedido(t),
  ...reglasDelEstado(t),
  ...reglasDeLoCertificado(t),
];

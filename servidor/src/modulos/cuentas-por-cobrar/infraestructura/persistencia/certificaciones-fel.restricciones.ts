import { sql } from 'drizzle-orm';
import { check } from 'drizzle-orm/pg-core';
import { largo, largoOpcional, lista, type Cols } from './compartido.js';
import { TIPOS_DE_DTE_DE_FORMA } from './formas-de-venta.tablas.js';

export const ORIGENES_DE_CERTIFICACION = ['venta_formal', 'venta_de_control', 'regularizacion', 'devolucion'] as const;
/** Los DTE que no emite la venta: la nota de crédito y la de abono de una devolución. */
export const TIPOS_DE_DTE_DE_NOTA = ['NCRE', 'NABN'] as const;
export const MEDIOS_DE_CERTIFICACION = ['certificador', 'transcripcion', 'importacion'] as const;
export const VERIFICACIONES = ['sin_verificar', 'verificado', 'con_diferencias', 'no_encontrado'] as const;
export const CAMPOS_VERIFICABLES = [
  'tipo_dte',
  'serie',
  'numero',
  'fecha_de_emision',
  'nit_del_emisor',
  'codigo_de_establecimiento',
  'total',
  'nit_del_receptor',
] as const;
export type OrigenDeCertificacion = (typeof ORIGENES_DE_CERTIFICACION)[number];
export type MedioDeCertificacion = (typeof MEDIOS_DE_CERTIFICACION)[number];
export type VerificacionDeCertificacion = (typeof VERIFICACIONES)[number];

/** Las columnas de `certificaciones_fel` que usan sus restricciones (la tabla las pasa desde su callback). */
export type ColumnasDeCertificacion = Cols<
  | 'id'
  | 'empresaId'
  | 'origen'
  | 'medio'
  | 'subtipoDeImportacion'
  | 'importacionId'
  | 'autorizacion'
  | 'tipoDte'
  | 'serie'
  | 'numero'
  | 'fechaDeEmision'
  | 'emitidoEn'
  | 'certificadoEn'
  | 'nitDelEmisor'
  | 'codigoDeEstablecimiento'
  | 'nitDelCertificador'
  | 'nombreDelCertificador'
  | 'pdfArchivoId'
  | 'xmlArchivoId'
  | 'documentoDeLibroId'
  | 'verificacion'
  | 'camposConDiferencias'
  | 'verificadoPor'
  | 'verificadoEn'
  | 'escritaPor'
  | 'estadoSat'
  | 'anuladoEnLaSatEn'
  | 'motivoDeAnulacionSat'
  | 'medioDeAnulacion'
  | 'anulacionRegistradaPor'
  | 'anulacionRegistradaEn'
  | 'anulacionArchivoId'
  | 'descartadaEn'
>;
type T = ColumnasDeCertificacion;

/** La nota de una devolución es la única que lleva NCRE o NABN, y solo transcrita (VCJ-14). */
const restriccionesDeNota = (t: T) => [
  check(
    'certificaciones_fel_devolucion_solo_transcrita',
    sql`${t.origen} <> 'devolucion' or ${t.medio} = 'transcripcion'`,
  ),
  check(
    'certificaciones_fel_nota_solo_en_devolucion',
    sql`(${t.origen} = 'devolucion') = (${t.tipoDte} in (${lista(TIPOS_DE_DTE_DE_NOTA)}))`,
  ),
];

/** Qué es la certificación y cómo llegó: transcripción, certificador o importación (§25.17.3 y §25.20). */
export const restriccionesDeOrigen = (t: T) => [
  check('certificaciones_fel_origen_valido', sql`${t.origen} in (${lista(ORIGENES_DE_CERTIFICACION)})`),
  check('certificaciones_fel_medio_valido', sql`${t.medio} in (${lista(MEDIOS_DE_CERTIFICACION)})`),
  check(
    'certificaciones_fel_control_solo_transcrito',
    sql`${t.origen} <> 'venta_de_control' or ${t.medio} = 'transcripcion'`,
  ),
  ...restriccionesDeNota(t),
  check(
    'certificaciones_fel_importacion_solo_formal',
    sql`${t.medio} <> 'importacion' or ${t.origen} = 'venta_formal'`,
  ),
  check(
    'certificaciones_fel_subtipo_valido',
    sql`${t.subtipoDeImportacion} is null or ${t.subtipoDeImportacion} in ('xml', 'excel')`,
  ),
  check(
    'certificaciones_fel_subtipo_en_importacion',
    sql`(${t.medio} = 'importacion') = (${t.subtipoDeImportacion} is not null)`,
  ),
  check(
    'certificaciones_fel_lote_en_importacion',
    sql`(${t.medio} = 'importacion') = (${t.importacionId} is not null)`,
  ),
];

/** La identidad del DTE: tipo, formato de lo escrito y la fecha de Guatemala (contador F1). */
export const restriccionesDeIdentidad = (t: T) => [
  check(
    'certificaciones_fel_tipo_dte_valido',
    sql`${t.tipoDte} in (${lista([...TIPOS_DE_DTE_DE_FORMA, ...TIPOS_DE_DTE_DE_NOTA])})`,
  ),
  largo('certificaciones_fel_serie_larga', t.serie, 20),
  largo('certificaciones_fel_numero_largo', t.numero, 20),
  largo('certificaciones_fel_nit_del_emisor_largo', t.nitDelEmisor, 20),
  largoOpcional('certificaciones_fel_nit_del_certificador_largo', t.nitDelCertificador, 20),
  largoOpcional('certificaciones_fel_nombre_del_certificador_largo', t.nombreDelCertificador, 200),
  check(
    'certificaciones_fel_establecimiento_positivo',
    sql`${t.codigoDeEstablecimiento} is null or ${t.codigoDeEstablecimiento} > 0`,
  ),
  check(
    'certificaciones_fel_fecha_de_guatemala',
    sql`${t.emitidoEn} is null or ${t.fechaDeEmision} = (${t.emitidoEn} at time zone 'America/Guatemala')::date`,
  ),
];

/** Del certificador o importada desde su XML: los datos obligatorios y el XML mismo (seguridad H8.5 y H5, §25.20). */
export const restriccionesDeLaPruebaDelCertificador = (t: T) => [
  check(
    'certificaciones_fel_datos_del_certificador',
    sql`(${t.medio} <> 'certificador' and ${t.subtipoDeImportacion} is distinct from 'xml')
      or (num_nonnulls(${t.certificadoEn}, ${t.nitDelCertificador}, ${t.emitidoEn}, ${t.codigoDeEstablecimiento}, ${t.xmlArchivoId}) = 5)`,
  ),
  check(
    'certificaciones_fel_xml_solo_con_prueba',
    sql`${t.xmlArchivoId} is null or ${t.medio} = 'certificador' or ${t.subtipoDeImportacion} = 'xml'`,
  ),
];

/** Un archivo, un solo papel en la fila (seguridad H1): el PDF, el XML y la constancia son archivos distintos. */
export const restriccionesDeArchivosDistintos = (t: T) => [
  check(
    'certificaciones_fel_pdf_y_xml_distintos',
    sql`${t.pdfArchivoId} is null or ${t.xmlArchivoId} is null or ${t.pdfArchivoId} <> ${t.xmlArchivoId}`,
  ),
  check(
    'certificaciones_fel_pdf_y_anulacion_distintos',
    sql`${t.pdfArchivoId} is null or ${t.anulacionArchivoId} is null or ${t.pdfArchivoId} <> ${t.anulacionArchivoId}`,
  ),
  check(
    'certificaciones_fel_xml_y_anulacion_distintos',
    sql`${t.xmlArchivoId} is null or ${t.anulacionArchivoId} is null or ${t.xmlArchivoId} <> ${t.anulacionArchivoId}`,
  ),
];

/** Verificación contra la bandeja de la SAT (seguridad H4 y H5; SEG-NC5 sin excepción para el Excel, H-I1). */
export const restriccionesDeVerificacion = (t: T) => [
  check('certificaciones_fel_verificacion_valida', sql`${t.verificacion} in (${lista(VERIFICACIONES)})`),
  check(
    'certificaciones_fel_verificada_con_fecha',
    sql`(${t.verificacion} = 'sin_verificar') = (${t.verificadoEn} is null)`,
  ),
  check(
    'certificaciones_fel_nacen_sin_verificar',
    sql`${t.verificacion} <> 'sin_verificar' or ${t.medio} = 'transcripcion' or ${t.subtipoDeImportacion} = 'excel'`,
  ),
  check(
    'certificaciones_fel_verificada_por_persona',
    sql`${t.verificacion} = 'sin_verificar' or ${t.verificadoPor} is not null
      or (${t.verificacion} = 'verificado' and (${t.medio} = 'certificador' or ${t.subtipoDeImportacion} = 'xml'))`,
  ),
  check('certificaciones_fel_verifica_otro', sql`${t.verificadoPor} is null or ${t.verificadoPor} <> ${t.escritaPor}`),
];

/** Lo que no coincidió en el último cruce con la bandeja (contador F2). */
export const restriccionesDeDiferencias = (t: T) => [
  check(
    'certificaciones_fel_diferencias_conocidas',
    sql`${t.camposConDiferencias} is null or ${t.camposConDiferencias} <@ array[${sql.raw(
      CAMPOS_VERIFICABLES.map((campo) => `'${campo}'`).join(', '),
    )}]::text[]`,
  ),
  check(
    'certificaciones_fel_diferencias_coherentes',
    sql`(${t.verificacion} = 'con_diferencias') = (${t.camposConDiferencias} is not null and cardinality(${t.camposConDiferencias}) > 0)`,
  ),
];

/** La anulación ante la SAT se anota en la misma fila: nunca se borra el DTE (contador F6). */
export const restriccionesDeAnulacionSat = (t: T) => [
  check('certificaciones_fel_estado_sat_valido', sql`${t.estadoSat} in ('vigente', 'anulado')`),
  check(
    'certificaciones_fel_anulacion_completa',
    sql`(${t.estadoSat} = 'anulado') = (num_nonnulls(${t.anuladoEnLaSatEn}, ${t.motivoDeAnulacionSat}, ${t.medioDeAnulacion}, ${t.anulacionRegistradaPor}, ${t.anulacionRegistradaEn}) = 5)`,
  ),
  check(
    'certificaciones_fel_constancia_con_anulacion',
    sql`${t.anulacionArchivoId} is null or ${t.estadoSat} = 'anulado'`,
  ),
  check(
    'certificaciones_fel_medio_de_anulacion_valido',
    sql`${t.medioDeAnulacion} is null or ${t.medioDeAnulacion} in ('certificador', 'transcripcion')`,
  ),
  largoOpcional('certificaciones_fel_motivo_de_anulacion_largo', t.motivoDeAnulacionSat, 255),
];

/** Solo se descarta una transcripción de una venta formal que la SAT no tiene anulada (VCJ-9). */
export const restriccionesDeDescarte = (t: T) => [
  check(
    'certificaciones_fel_descartada_solo_transcrita',
    sql`${t.descartadaEn} is null or (${t.medio} = 'transcripcion' and ${t.origen} in ('venta_formal', 'devolucion') and ${t.estadoSat} = 'vigente')`,
  ),
];

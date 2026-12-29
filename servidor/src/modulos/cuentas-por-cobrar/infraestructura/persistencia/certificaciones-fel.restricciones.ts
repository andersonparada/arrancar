import { sql } from 'drizzle-orm';
import { check } from 'drizzle-orm/pg-core';
import { largo, largoOpcional, lista, type Cols } from './compartido.js';
import { TIPOS_DE_DTE_DE_FORMA } from './formas-de-venta.tablas.js';

export const ORIGENES_DE_CERTIFICACION = [
  'venta_formal',
  'venta_de_control',
  'regularizacion',
  'devolucion',
  'nota_de_venta',
] as const;
/** Los DTE que no emite la venta: de una devolución o de una nota de venta. */
export const TIPOS_DE_DTE_DE_NOTA = ['NCRE', 'NABN', 'NDEB'] as const;
const TIPOS_DE_DEVOLUCION = ['NCRE', 'NABN'] as const;
const TIPOS_DE_NOTA_DE_VENTA = ['NCRE', 'NABN', 'NDEB'] as const;
export const CAPTURAS_DE_CERTIFICACION = ['automatica', 'manual'] as const;
export type CapturaDeCertificacion = (typeof CAPTURAS_DE_CERTIFICACION)[number];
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
  | 'captura'
  | 'subtipoDeImportacion'
  | 'importacionId'
  | 'solicitudId'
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

const restriccionesDeNota = (t: T) => [
  check(
    'certificaciones_fel_nota_segun_origen',
    sql`case ${t.origen}
      when 'devolucion' then ${t.tipoDte} in (${lista(TIPOS_DE_DEVOLUCION)})
      when 'nota_de_venta' then ${t.tipoDte} in (${lista(TIPOS_DE_NOTA_DE_VENTA)})
      else ${t.tipoDte} not in (${lista(TIPOS_DE_DTE_DE_NOTA)})
    end`,
  ),
  check('certificaciones_fel_captura_valida', sql`${t.captura} in (${lista(CAPTURAS_DE_CERTIFICACION)})`),
  check(
    'certificaciones_fel_solicitud_solo_del_certificador',
    sql`${t.solicitudId} is null or ${t.medio} = 'certificador'`,
  ),
  check('certificaciones_fel_manual_del_certificador', sql`${t.captura} <> 'manual' or ${t.medio} = 'certificador'`),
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
    sql`${t.verificacion} <> 'sin_verificar' or ${t.medio} = 'transcripcion' or ${t.subtipoDeImportacion} = 'excel'
      or ${t.captura} = 'manual'`,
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

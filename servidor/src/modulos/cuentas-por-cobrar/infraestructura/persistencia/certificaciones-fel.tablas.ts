import { sql } from 'drizzle-orm';
import { date, foreignKey, index, integer, text, timestamp, unique, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { archivos } from '../../../core/archivos/infraestructura/persistencia/archivos.tablas.js';
import {
  autoria,
  deLaTransaccion,
  idPrimario,
  marcasDeTiempo,
  politicaPorEmpresa,
} from '../../../core/base-datos/columnas.js';
import { solicitudes } from '../../../facturacion-fel/infraestructura/persistencia/solicitudes.tablas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { usuarios } from '../../../core/identidad/infraestructura/persistencia/usuarios.tablas.js';
import { documentos as documentosDeVenta } from '../../../libro-de-ventas/infraestructura/persistencia/documentos.tablas.js';
import {
  restriccionesDeAnulacionSat,
  restriccionesDeDescarte,
  type EstadoEnLaSat,
} from './certificaciones-fel-sat.restricciones.js';
import {
  restriccionesDeArchivosDistintos,
  restriccionesDeDiferencias,
  restriccionesDeIdentidad,
  restriccionesDeLaPruebaDelCertificador,
  restriccionesDeOrigen,
  restriccionesDeVerificacion,
  type CapturaDeCertificacion,
  type ColumnasDeCertificacion as T,
  type MedioDeCertificacion,
  type OrigenDeCertificacion,
  type VerificacionDeCertificacion,
} from './certificaciones-fel.restricciones.js';
import { esquemaCuentasPorCobrar } from './esquema.tablas.js';
import { importacionesDeVentas } from './importaciones-de-ventas.tablas.js';

const llavesDeArchivos = (t: T) => [
  foreignKey({
    name: 'certificaciones_fel_pdf_fk',
    columns: [t.pdfArchivoId, t.empresaId],
    foreignColumns: [archivos.id, archivos.empresaId],
  }),
  foreignKey({
    name: 'certificaciones_fel_xml_fk',
    columns: [t.xmlArchivoId, t.empresaId],
    foreignColumns: [archivos.id, archivos.empresaId],
  }),
  foreignKey({
    name: 'certificaciones_fel_anulacion_fk',
    columns: [t.anulacionArchivoId, t.empresaId],
    foreignColumns: [archivos.id, archivos.empresaId],
  }),
];

/** De dónde salió: el lote que la importó o la solicitud que la certificó. */
const llavesDelMedio = (t: T) => [
  foreignKey({
    name: 'certificaciones_fel_importacion_fk',
    columns: [t.importacionId, t.empresaId],
    foreignColumns: [importacionesDeVentas.id, importacionesDeVentas.empresaId],
  }),
  foreignKey({
    name: 'certificaciones_fel_solicitud_fk',
    columns: [t.solicitudId, t.empresaId],
    foreignColumns: [solicitudes.id, solicitudes.empresaId],
  }),
];

const llaves = (t: T) => [
  ...llavesDelMedio(t),
  foreignKey({
    name: 'certificaciones_fel_documento_de_libro_fk',
    columns: [t.documentoDeLibroId, t.empresaId],
    foreignColumns: [documentosDeVenta.id, documentosDeVenta.empresaId],
  }),
  ...llavesDeArchivos(t),
];

const unicos = (t: T) => [
  unique('certificaciones_fel_id_empresa_unico').on(t.id, t.empresaId),
  unique('certificaciones_fel_id_empresa_origen_unico').on(t.id, t.empresaId, t.origen),
  unique('certificaciones_fel_id_empresa_origen_medio_unico').on(t.id, t.empresaId, t.origen, t.medio),
  uniqueIndex('certificaciones_fel_autorizacion_unica')
    .on(t.empresaId, t.autorizacion)
    .where(sql`${t.descartadaEn} is null`),
  uniqueIndex('certificaciones_fel_identidad_unica')
    .on(t.empresaId, t.tipoDte, t.serie, t.numero)
    .where(sql`${t.descartadaEn} is null`),
  uniqueIndex('certificaciones_fel_pdf_unico')
    .on(t.pdfArchivoId)
    .where(sql`${t.pdfArchivoId} is not null`),
  uniqueIndex('certificaciones_fel_xml_unico')
    .on(t.xmlArchivoId)
    .where(sql`${t.xmlArchivoId} is not null`),
  uniqueIndex('certificaciones_fel_anulacion_unica')
    .on(t.anulacionArchivoId)
    .where(sql`${t.anulacionArchivoId} is not null`),
  uniqueIndex('certificaciones_fel_documento_de_libro_unico')
    .on(t.documentoDeLibroId)
    // La que sustituye a la rechazada por la SAT cuelga del mismo documento del libro.
    .where(sql`${t.documentoDeLibroId} is not null and ${t.estadoSat} <> 'rechazado'`),
];

const indices = (t: T) => [
  uniqueIndex('certificaciones_fel_solicitud_unica')
    .on(t.solicitudId)
    .where(sql`${t.solicitudId} is not null`),
  index('certificaciones_fel_por_verificar_idx')
    .on(t.empresaId, t.verificacion)
    .where(sql`${t.verificacion} <> 'verificado'`),
  index('certificaciones_fel_estado_sat_idx').on(t.empresaId, t.estadoSat, t.fechaDeEmision),
  index('certificaciones_fel_emision_idx').on(t.empresaId, t.fechaDeEmision),
  index('certificaciones_fel_importacion_idx')
    .on(t.importacionId)
    .where(sql`${t.importacionId} is not null`),
  index('certificaciones_fel_verificado_por_idx')
    .on(t.verificadoPor)
    .where(sql`${t.verificadoPor} is not null`),
];

/**
 * Una fila por DTE que este módulo emitió o registró (§25.17): autorización, serie, número, fechas, certificador,
 * archivos, estado ante la SAT y quién la escribió y verificó. La venta (o la regularización) apunta a ella, y la base
 * garantiza que una venta formal certificada tenga la suya y una pendiente no. Sin `delete`: la anulación en la SAT se
 * anota en la misma fila. Sin montos ni clientes: eso vive en el documento dueño, que tiene RLS por caja. La llave de
 * identidad hacia el Libro de ventas (tipo, serie, número y fecha iguales) queda para cuando el libro tenga su único
 * (LV-C); mientras, la llave liga solo el documento. Los disparadores de la `0001` protegen lo que el permiso por
 * columna no distingue.
 */
export const certificacionesFel = esquemaCuentasPorCobrar.table(
  'certificaciones_fel',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    origen: text().$type<OrigenDeCertificacion>().notNull(),
    medio: text().$type<MedioDeCertificacion>().notNull(),
    captura: text().$type<CapturaDeCertificacion>().notNull().default('automatica'),
    subtipoDeImportacion: text().$type<'xml' | 'excel'>(),
    importacionId: uuid(),
    /** La solicitud que la certificó: obligatoria en las del certificador (la base comprueba que coincida). */
    solicitudId: uuid(),
    autorizacion: uuid().notNull(),
    tipoDte: text().notNull(),
    serie: text().notNull(),
    numero: text().notNull(),
    fechaDeEmision: date().notNull(),
    emitidoEn: timestamp({ withTimezone: true }),
    certificadoEn: timestamp({ withTimezone: true }),
    nitDelEmisor: text().notNull(),
    codigoDeEstablecimiento: integer(),
    nitDelCertificador: text(),
    nombreDelCertificador: text(),
    pdfArchivoId: uuid(),
    xmlArchivoId: uuid(),
    documentoDeLibroId: uuid(),
    verificacion: text().$type<VerificacionDeCertificacion>().notNull(),
    camposConDiferencias: text().array(),
    verificadoPor: uuid().references(() => usuarios.id),
    verificadoEn: timestamp({ withTimezone: true }),
    escritaPor: uuid()
      .notNull()
      .default(deLaTransaccion.usuario())
      .references(() => usuarios.id),
    estadoSat: text().$type<EstadoEnLaSat>().notNull().default('vigente'),
    anuladoEnLaSatEn: timestamp({ withTimezone: true }),
    fechaDeAnulacionSat: date().generatedAlwaysAs(sql`((anulado_en_la_sat_en at time zone 'America/Guatemala')::date)`),
    motivoDeAnulacionSat: text(),
    medioDeAnulacion: text().$type<'certificador' | 'transcripcion'>(),
    anulacionRegistradaPor: uuid().references(() => usuarios.id),
    anulacionRegistradaEn: timestamp({ withTimezone: true }),
    anulacionArchivoId: uuid(),
    /** Transcripción que se descartó por un error de captura (VCJ-9): deja libre la factura para registrarla bien. */
    descartadaEn: timestamp({ withTimezone: true }),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    ...llaves(t),
    ...unicos(t),
    ...indices(t),
    ...restriccionesDeOrigen(t),
    ...restriccionesDeIdentidad(t),
    ...restriccionesDeLaPruebaDelCertificador(t),
    ...restriccionesDeArchivosDistintos(t),
    ...restriccionesDeVerificacion(t),
    ...restriccionesDeDiferencias(t),
    ...restriccionesDeAnulacionSat(t),
    ...restriccionesDeDescarte(t),
    politicaPorEmpresa(),
  ],
);

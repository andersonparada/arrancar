import { sql } from 'drizzle-orm';
import {
  boolean,
  foreignKey,
  index,
  integer,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
  type AnyPgColumn,
} from 'drizzle-orm/pg-core';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { archivos } from '../../../core/archivos/infraestructura/persistencia/archivos.tablas.js';
import { cuentas } from '../../../core/cuentas/infraestructura/persistencia/cuentas.tablas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { usuarios } from '../../../core/identidad/infraestructura/persistencia/usuarios.tablas.js';
import { conexiones } from './conexiones.tablas.js';
import { esquemaFacturacionFel } from './esquema.tablas.js';
import { reglasDeLaSolicitud } from './solicitudes.reglas.js';

const momento = () => timestamp({ withTimezone: true });

const columnasDelPedido = {
  id: idPrimario(),
  empresaId: uuid()
    .notNull()
    .references(() => empresas.id, { onDelete: 'cascade' }),
  cuentaId: uuid()
    .notNull()
    .references(() => cuentas.id, { onDelete: 'cascade' }),
  conexionId: uuid().notNull(),
  operacion: text().notNull(),
  clase: text().notNull().default('documento'),
  /** Contra la conexión, por una llave: un documento real no sale por una conexión de pruebas (H7). */
  usoRequerido: text()
    .notNull()
    .generatedAlwaysAs(sql`case when clase = 'prueba' then 'pruebas' else 'operacion' end`),
  recursoDueno: text(),
  documentoDuenoId: uuid(),
  tipoDte: text().notNull(),
  versionDelCatalogo: text().notNull(),
  huellaDelDocumento: text().notNull(),
  emitidoEn: momento().notNull(),
  solicitadaPor: uuid()
    .notNull()
    .references(() => usuarios.id),
};

const columnasDelEnvio = {
  estado: text().notNull().default('pendiente'),
  motivoDeRevision: text(),
  camposConDiferencias: text().array(),
  intentos: integer().notNull().default(0),
  proximoIntentoEn: momento().notNull().defaultNow(),
  tomaId: uuid(),
  tomadaHasta: momento(),
  enviadaEn: momento(),
  /** Una persona dijo «no salió»: solo importa con un certificador que ni consulta ni devuelve el original. */
  reenvioAutorizadoPor: uuid(),
  /** La resolvió quien la facturó, porque nadie más podía (§7.3). */
  autoaprobada: boolean().notNull().default(false),
  entregadaAlDuenoEn: momento(),
  errorDeEntrega: text(),
  /** El código del error con que falló registrarla: con él la bandeja ofrece la salida que corresponde. */
  codigoDeErrorDeEntrega: text(),
  /** Quién pidió registrarla en su mes aunque ya estuviera declarado, y por qué (§8.2). */
  mesDeclaradoMotivo: text(),
  mesDeclaradoPor: uuid().references(() => usuarios.id),
  /** La rechazada que ya se corrigió o cuya venta se anuló: deja de pedir que alguien haga algo. */
  atendidaEn: momento(),
};

const columnasDeLoCertificado = {
  codigoDeRechazo: text(),
  motivoDeRechazo: text(),
  autorizacion: uuid(),
  serie: text(),
  numero: text(),
  certificadoEn: momento(),
  anuladoEn: momento(),
  nitDelCertificador: text(),
  nombreDelCertificador: text(),
  xmlArchivoId: uuid(),
  pdfArchivoId: uuid(),
  captura: text().notNull().default('automatica'),
  aceptacion: text(),
  aceptacionEn: momento(),
  motivoDeLaSat: text(),
  sustituidaEn: momento(),
  /** Cómo se resolvió la que la SAT rechazó sin que otra solicitud la sustituyera. */
  rechazoResuelto: text().$type<'sustituida_fuera' | 'venta_anulada' | 'cierre_con_motivo' | 'nota_decidida'>(),
  /** «serie-número» de la sustituta hecha fuera del sistema. */
  sustitutaExterna: text(),
  solicitudAnuladaId: uuid(),
  reemplazaAId: uuid(),
  /** Reservadas para la contingencia. */
  numeroDeAcceso: integer(),
  enContingenciaDesde: momento(),
};

type Columnas = Record<'id' | 'empresaId', AnyPgColumn>;
type Llaves = Columnas &
  Record<
    'conexionId' | 'usoRequerido' | 'xmlArchivoId' | 'pdfArchivoId' | 'solicitudAnuladaId' | 'reemplazaAId',
    AnyPgColumn
  >;

const aSiMisma = (nombre: string, t: Columnas, columna: AnyPgColumn) =>
  foreignKey({ name: nombre, columns: [columna, t.empresaId], foreignColumns: [t.id, t.empresaId] });

const aUnArchivo = (nombre: string, t: Columnas, columna: AnyPgColumn) =>
  foreignKey({ name: nombre, columns: [columna, t.empresaId], foreignColumns: [archivos.id, archivos.empresaId] });

function llaves(t: Llaves) {
  return [
    foreignKey({
      name: 'solicitudes_conexion_fk',
      columns: [t.conexionId, t.empresaId, t.usoRequerido],
      foreignColumns: [conexiones.id, conexiones.empresaId, conexiones.uso],
    }),
    aUnArchivo('solicitudes_xml_fk', t, t.xmlArchivoId),
    aUnArchivo('solicitudes_pdf_fk', t, t.pdfArchivoId),
    aSiMisma('solicitudes_anulada_fk', t, t.solicitudAnuladaId),
    aSiMisma('solicitudes_reemplaza_fk', t, t.reemplazaAId),
  ];
}

type ColumnasConLlave = Record<
  'pdfArchivoId' | 'solicitudAnuladaId' | 'reemplazaAId' | 'cuentaId' | 'solicitadaPor' | 'mesDeclaradoPor',
  AnyPgColumn
>;

/** Las llaves que ningún otro índice cubre. */
const indicesDeLlaves = (t: ColumnasConLlave) => [
  index('solicitudes_pdf_idx')
    .on(t.pdfArchivoId)
    .where(sql`${t.pdfArchivoId} is not null`),
  index('solicitudes_anulada_idx')
    .on(t.solicitudAnuladaId)
    .where(sql`${t.solicitudAnuladaId} is not null`),
  index('solicitudes_reemplaza_idx')
    .on(t.reemplazaAId)
    .where(sql`${t.reemplazaAId} is not null`),
  index('solicitudes_mes_declarado_por_idx')
    .on(t.mesDeclaradoPor)
    .where(sql`${t.mesDeclaradoPor} is not null`),
  index('solicitudes_cuenta_idx').on(t.cuentaId),
  index('solicitudes_solicitada_por_idx').on(t.solicitadaPor),
];

/** Lo que se pidió certificar o anular. Su id es la referencia que viaja al certificador. No se borra. */
export const solicitudes = esquemaFacturacionFel.table(
  'solicitudes',
  { ...columnasDelPedido, ...columnasDelEnvio, ...columnasDeLoCertificado, ...marcasDeTiempo, ...autoria },
  (t) => [
    unique('solicitudes_id_empresa_unico').on(t.id, t.empresaId),
    ...indicesDeLlaves(t),
    /** La garantía contra la doble factura: un documento tiene una sola solicitud viva por operación. */
    uniqueIndex('solicitudes_viva_unica')
      .on(t.empresaId, t.recursoDueno, t.documentoDuenoId, t.operacion)
      .where(
        sql`${t.clase} = 'documento' and ${t.estado} not in ('rechazada', 'cancelada') and ${t.sustituidaEn} is null`,
      ),
    uniqueIndex('solicitudes_autorizacion_unica')
      .on(t.empresaId, t.autorizacion)
      .where(sql`${t.operacion} = 'emitir' and ${t.autorizacion} is not null`),
    index('solicitudes_por_trabajar_idx')
      .on(t.proximoIntentoEn)
      .where(
        sql`${t.estado} in ('pendiente', 'enviando', 'incierta', 'recibida') or (${t.estado} in ('certificada', 'rechazada') and ${t.clase} = 'documento' and ${t.entregadaAlDuenoEn} is null)`,
      ),
    index('solicitudes_estado_idx').on(t.empresaId, t.estado, t.creadoEn),
    index('solicitudes_conexion_idx').on(t.conexionId),
    index('solicitudes_xml_idx').on(t.xmlArchivoId),
    ...llaves(t),
    ...reglasDeLaSolicitud(t),
    politicaPorEmpresa(),
  ],
);

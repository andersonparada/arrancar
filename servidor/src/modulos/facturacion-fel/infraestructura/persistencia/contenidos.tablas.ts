import { sql } from 'drizzle-orm';
import {
  check,
  foreignKey,
  index,
  integer,
  jsonb,
  pgPolicy,
  text,
  timestamp,
  unique,
  uuid,
  type AnyPgColumn,
} from 'drizzle-orm/pg-core';
import { bytea } from '../../../core/base-datos/bytea.js';
import {
  autoria,
  empresaDeLaTransaccion,
  idPrimario,
  marcasDeTiempo,
  politicasDeSoloAgregarPorEmpresa,
  rolAplicacion,
} from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { esquemaFacturacionFel } from './esquema.tablas.js';
import { solicitudes } from './solicitudes.tablas.js';

/**
 * Se escribe y no se lee: montos y clientes no se saltan el permiso por caja (M1). La lectura va por funciones que
 * exigen la toma vigente.
 */
const soloEscribir = () => [
  pgPolicy('agregar_en_la_empresa', {
    as: 'permissive',
    for: 'insert',
    to: rolAplicacion,
    withCheck: sql.raw(`empresa_id = ${empresaDeLaTransaccion}`),
  }),
  pgPolicy('nadie_lee', { as: 'permissive', for: 'select', to: rolAplicacion, using: sql`false` }),
];

const deLaEmpresa = () =>
  uuid()
    .notNull()
    .references(() => empresas.id, { onDelete: 'cascade' });

const aLaSolicitud = (nombre: string, t: Record<'solicitudId' | 'empresaId', AnyPgColumn>) =>
  foreignKey({
    name: nombre,
    columns: [t.solicitudId, t.empresaId],
    foreignColumns: [solicitudes.id, solicitudes.empresaId],
  });

export const contenidosDeSolicitud = esquemaFacturacionFel.table(
  'contenidos_de_solicitud',
  {
    solicitudId: uuid().primaryKey(),
    empresaId: deLaEmpresa(),
    documento: jsonb().notNull(),
    xmlEnviado: text().notNull(),
    frases: jsonb().notNull(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    aLaSolicitud('contenidos_de_solicitud_solicitud_fk', t),
    check('contenidos_de_solicitud_documento', sql`octet_length(${t.documento}::text) <= 524288`),
    check('contenidos_de_solicitud_xml', sql`octet_length(${t.xmlEnviado}) <= 1048576`),
    ...soloEscribir(),
  ],
);

/** La respuesta del certificador tal como llegó. */
export const respuestas = esquemaFacturacionFel.table(
  'respuestas',
  {
    id: idPrimario(),
    empresaId: deLaEmpresa(),
    solicitudId: uuid().notNull(),
    tomaId: uuid().notNull(),
    bytes: bytea(),
    sha256: text().notNull(),
    recibidaEn: timestamp({ withTimezone: true }).notNull().defaultNow(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    aLaSolicitud('respuestas_solicitud_fk', t),
    index('respuestas_solicitud_idx').on(t.solicitudId, t.recibidaEn),
    check('respuestas_bytes', sql`octet_length(${t.bytes}) <= 5242880`),
    ...soloEscribir(),
  ],
);

export const intentos = esquemaFacturacionFel.table(
  'intentos',
  {
    id: idPrimario(),
    empresaId: deLaEmpresa(),
    solicitudId: uuid().notNull(),
    numero: integer().notNull(),
    accion: text().notNull(),
    empezoEn: timestamp({ withTimezone: true }).notNull(),
    duracionMs: integer().notNull(),
    resultado: text().notNull(),
    codigo: text(),
    mensaje: text(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    aLaSolicitud('intentos_solicitud_fk', t),
    unique('intentos_numero_unico').on(t.solicitudId, t.numero),
    check('intentos_accion', sql`${t.accion} in ('enviar', 'consultar', 'anular')`),
    check('intentos_mensaje', sql`char_length(${t.mensaje}) <= 1000`),
    ...politicasDeSoloAgregarPorEmpresa(),
  ],
);

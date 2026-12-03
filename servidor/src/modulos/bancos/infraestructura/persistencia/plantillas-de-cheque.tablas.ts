import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  foreignKey,
  index,
  integer,
  jsonb,
  primaryKey,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';
import {
  deLaTransaccion,
  idPrimario,
  politicasDeSoloAgregarPorSuperacceso,
} from '../../../core/base-datos/columnas.js';
import type { ClaveDePlantilla } from '../../dominio/formatos-de-cheque/clave-de-plantilla.js';
import { esquemaBancos } from './esquema.tablas.js';

/**
 * Cada base de cheque de la instalación (`diseno-impresion-de-cheques.md` §13.3). Solo crece: no hay `update` ni
 * `delete` (lo impone la RLS) y agregar exige superacceso. `creada_en` y `creada_por` los impone el disparador
 * `bancos.autoria_de_plantillas_de_cheque` (migración 0043), sin importar lo que traiga el `insert`.
 */
export const plantillasDeCheque = esquemaBancos.table(
  'plantillas_de_cheque',
  {
    clave: text().$type<ClaveDePlantilla>().primaryKey(),
    creadaEn: timestamp({ withTimezone: true }).notNull().defaultNow(),
    /** Nulo solo en la semilla, que inserta el dueño de las tablas. */
    creadaPor: uuid(),
  },
  (t) => [
    check('plantillas_de_cheque_clave_valida', sql`${t.clave} ~ '^[a-z][a-z0-9_]{2,39}$'`),
    ...politicasDeSoloAgregarPorSuperacceso(),
  ],
);

/**
 * Cada publicación, inactivación o reactivación de una base: el formato completo de esa versión y su huella. Las
 * versiones son inmutables; la última de cada clave es la vigente. La historia es la única auditoría de la base.
 */
export const versionesDePlantillasDeCheque = esquemaBancos.table(
  'versiones_de_plantillas_de_cheque',
  {
    clave: text().$type<ClaveDePlantilla>().notNull(),
    numero: integer().notNull(),
    accion: text().$type<'publicar' | 'inactivar' | 'reactivar'>().notNull(),
    nombre: text().notNull(),
    descripcion: text().notNull(),
    /** El `FormatoDeCheque` completo, validado con el esquema estricto y los límites del papel al publicar. */
    formato: jsonb().notNull(),
    huella: text().notNull(),
    activa: boolean().notNull(),
    /** Qué se movió y por qué: lo leen todas las cuentas. Obligatorio desde la versión 2. */
    motivo: text(),
    creadaEn: timestamp({ withTimezone: true }).notNull().defaultNow(),
    creadaPor: uuid(),
  },
  (t) => [
    primaryKey({ name: 'versiones_de_plantillas_de_cheque_pkey', columns: [t.clave, t.numero] }),
    foreignKey({
      name: 'versiones_de_plantillas_de_cheque_clave_fk',
      columns: [t.clave],
      foreignColumns: [plantillasDeCheque.clave],
    }).onDelete('restrict'),
    check('versiones_de_plantillas_numero_valido', sql`${t.numero} >= 1`),
    check('versiones_de_plantillas_accion_valida', sql`${t.accion} in ('publicar', 'inactivar', 'reactivar')`),
    check('versiones_de_plantillas_la_primera_publica', sql`${t.numero} > 1 or ${t.accion} = 'publicar'`),
    check('versiones_de_plantillas_nombre_valido', sql`char_length(${t.nombre}) between 1 and 80`),
    check('versiones_de_plantillas_descripcion_valida', sql`char_length(${t.descripcion}) between 1 and 300`),
    check('versiones_de_plantillas_formato_objeto', sql`jsonb_typeof(${t.formato}) = 'object'`),
    check('versiones_de_plantillas_formato_pequeno', sql`octet_length(${t.formato}::text) <= 16384`),
    check('versiones_de_plantillas_huella_valida', sql`${t.huella} ~ '^v[0-9]+:[0-9a-f]{64}$'`),
    check(
      'versiones_de_plantillas_motivo_valido',
      sql`${t.numero} = 1 or coalesce(char_length(btrim(${t.motivo})) between 1 and 300, false)`,
    ),
    check('versiones_de_plantillas_autor_desde_la_segunda', sql`${t.numero} = 1 or ${t.creadaPor} is not null`),
    ...politicasDeSoloAgregarPorSuperacceso(),
  ],
);

/**
 * Soporte retira con urgencia una versión defectuosa que ya se adoptó (P-13.12): imprimir con ella pide confirmar. Solo
 * crece, con el mismo candado y la misma autoría impuesta (`bancos.autoria_de_retiros_de_versiones_de_cheque`).
 */
export const retirosDeVersionesDeCheque = esquemaBancos.table(
  'retiros_de_versiones_de_cheque',
  {
    id: idPrimario(),
    clave: text().$type<ClaveDePlantilla>().notNull(),
    numero: integer().notNull(),
    motivo: text().notNull(),
    creadoEn: timestamp({ withTimezone: true }).notNull().defaultNow(),
    creadoPor: uuid().notNull().default(deLaTransaccion.usuario()),
  },
  (t) => [
    foreignKey({
      name: 'retiros_de_versiones_de_cheque_version_fk',
      columns: [t.clave, t.numero],
      foreignColumns: [versionesDePlantillasDeCheque.clave, versionesDePlantillasDeCheque.numero],
    }).onDelete('restrict'),
    index('retiros_de_versiones_de_cheque_version_idx').on(t.clave, t.numero),
    check('retiros_de_versiones_de_cheque_motivo_valido', sql`char_length(btrim(${t.motivo})) between 1 and 300`),
    ...politicasDeSoloAgregarPorSuperacceso(),
  ],
);

import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  foreignKey,
  index,
  integer,
  jsonb,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { autoria, idPrimario, marcasDeTiempo, politicaPorCuenta } from '../../../core/base-datos/columnas.js';
import { nombreNormalizado } from '../../../core/base-datos/nombre-normalizado.js';
import { cuentas } from '../../../core/cuentas/infraestructura/persistencia/cuentas.tablas.js';
import { esquemaBancos } from './esquema.tablas.js';
import { versionesDePlantillasDeCheque } from './plantillas-de-cheque.tablas.js';

/**
 * Formatos de impresión de cheques de la cuenta suscriptora: una base de la instalación (`base`, en la `version_de_base` fijada) y lo que difiere de
 * ella (`ajustes`). La impresora de la oficina sirve a todas las empresas de la cuenta, por eso es por cuenta (RLS).
 */
export const formatosDeCheque = esquemaBancos.table(
  'formatos_de_cheque',
  {
    id: idPrimario(),
    cuentaId: uuid()
      .notNull()
      .references(() => cuentas.id, { onDelete: 'cascade' }),
    nombre: text().notNull(),
    base: text().notNull(),
    /** La versión de la base en que se fijó el formato: solo cambia al adoptar otra (la llave es `(base, version_de_base)`). */
    versionDeBase: integer().notNull(),
    /** Solo lo que difiere de la base; se valida con Zod al guardar y al leer. */
    ajustes: jsonb().notNull().default({}),
    /** Huella del formato resuelto (base + cuenta) cuando se confirmó la prueba: está probado si coincide con la actual. */
    huellaProbada: text(),
    /** Quién confirmó «la prueba quedó alineada»: sale del contexto, nunca del cuerpo. */
    probadoPor: uuid(),
    /** Cuándo se confirmó la prueba; dato informativo (lo que vale es la huella). */
    probadoEn: timestamp({ withTimezone: true }),
    activo: boolean().notNull().default(true),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    index('formatos_de_cheque_cuenta_idx').on(t.cuentaId),
    uniqueIndex('formatos_de_cheque_nombre_unico').on(t.cuentaId, nombreNormalizado(t.nombre)),
    check('formatos_de_cheque_nombre_valido', sql`char_length(btrim(${t.nombre})) between 1 and 80`),
    foreignKey({
      name: 'formatos_de_cheque_version_de_base_fk',
      columns: [t.base, t.versionDeBase],
      foreignColumns: [versionesDePlantillasDeCheque.clave, versionesDePlantillasDeCheque.numero],
    }).onDelete('restrict'),
    index('formatos_de_cheque_base_idx').on(t.base, t.versionDeBase),
    check('formatos_de_cheque_ajustes_pequenos', sql`octet_length(${t.ajustes}::text) <= 16384`),
    check('formatos_de_cheque_huella_valida', sql`${t.huellaProbada} ~ '^v[0-9]+:[0-9a-f]{64}$'`),
    check(
      'formatos_de_cheque_prueba_completa',
      sql`(${t.probadoEn} is null) = (${t.huellaProbada} is null) and (${t.probadoEn} is null) = (${t.probadoPor} is null)`,
    ),
    politicaPorCuenta(),
  ],
);

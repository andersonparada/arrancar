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
  type AnyPgColumn,
} from 'drizzle-orm/pg-core';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import type { ClaveDePlantilla } from '../../dominio/formatos-de-cheque/clave-de-plantilla.js';
import { formatosDeCheque } from './formatos-de-cheque.tablas.js';
import { versionesDePlantillasDeCheque } from './plantillas-de-cheque.tablas.js';
import { cuentasBancarias } from './cuentas-bancarias.tablas.js';
import { esquemaBancos } from './esquema.tablas.js';

interface ColumnasDelAjuste {
  ajusteDeFormato: AnyPgColumn;
  huellaProbada: AnyPgColumn;
  probadoPor: AnyPgColumn;
  probadoEn: AnyPgColumn;
}

/** Los checks del ajuste fino (objeto de hasta 16 KB) y de la prueba (huella con forma, y huella, autor y fecha juntos). */
const revisionesDelAjusteYLaPrueba = (t: ColumnasDelAjuste) => [
  check('chequeras_ajuste_objeto', sql`jsonb_typeof(${t.ajusteDeFormato}) = 'object'`),
  check('chequeras_ajuste_pequeno', sql`octet_length(${t.ajusteDeFormato}::text) <= 16384`),
  check('chequeras_huella_valida', sql`${t.huellaProbada} ~ '^v[0-9]+:[0-9a-f]{64}$'`),
  check(
    'chequeras_prueba_completa',
    sql`(${t.probadoEn} is null) = (${t.huellaProbada} is null) and (${t.probadoEn} is null) = (${t.probadoPor} is null)`,
  ),
];

/**
 * Rangos de cheques de una cuenta bancaria. Al crearla se insertan todos sus
 * cheques (`bancos.cheques`) como disponibles; no se borra, se inactiva.
 */
export const chequeras = esquemaBancos.table(
  'chequeras',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    cuentaBancariaId: uuid()
      .references((): AnyPgColumn => cuentasBancarias.id)
      .notNull(),
    serie: text(),
    desde: integer().notNull(),
    hasta: integer().notNull(),
    activa: boolean().default(true).notNull(),
    /** La que crea el sistema para los cheques de la carga inicial: solo tiene los que se cargan y nunca se ofrece para emitir. */
    deApertura: boolean().default(false).notNull(),
    /** Cómo se imprimen sus cheques: un formato de la cuenta o una plantilla de fábrica sin ajustes (a lo sumo uno). */
    formatoDeChequeId: uuid().references((): AnyPgColumn => formatosDeCheque.id, { onDelete: 'restrict' }),
    plantillaDeCheque: text().$type<ClaveDePlantilla>(),
    /** Solo con `plantilla_de_cheque`: la versión de la base en que se fijó; la fija el servidor, nunca el cuerpo. */
    versionDePlantilla: integer(),
    /** Ajuste fino de posiciones (capa 3, §13.5): solo la salida del parse de Zod. */
    ajusteDeFormato: jsonb().notNull().default({}),
    /** Huella del formato resuelto (tres capas) cuando se probó en esta chequera. */
    huellaProbada: text(),
    /** Quién confirmó la prueba de esta chequera: sale del contexto. */
    probadoPor: uuid(),
    probadoEn: timestamp({ withTimezone: true }),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    index('chequeras_cuenta_idx').on(t.cuentaBancariaId),
    index('chequeras_formato_idx').on(t.formatoDeChequeId),
    check('chequeras_un_formato', sql`not (${t.formatoDeChequeId} is not null and ${t.plantillaDeCheque} is not null)`),
    foreignKey({
      name: 'chequeras_version_de_plantilla_fk',
      columns: [t.plantillaDeCheque, t.versionDePlantilla],
      foreignColumns: [versionesDePlantillasDeCheque.clave, versionesDePlantillasDeCheque.numero],
    }).onDelete('restrict'),
    index('chequeras_plantilla_idx').on(t.plantillaDeCheque, t.versionDePlantilla),
    check('chequeras_plantilla_con_version', sql`(${t.plantillaDeCheque} is null) = (${t.versionDePlantilla} is null)`),
    ...revisionesDelAjusteYLaPrueba(t),
    check(
      'chequeras_apertura_sin_formato',
      sql`not ${t.deApertura} or (${t.formatoDeChequeId} is null and ${t.plantillaDeCheque} is null and ${t.ajusteDeFormato} = '{}'::jsonb and ${t.huellaProbada} is null)`,
    ),
    check('chequeras_desde_positivo', sql`${t.desde} > 0`),
    check('chequeras_hasta_valido', sql`${t.hasta} >= ${t.desde}`),
    check('chequeras_apertura_inactiva', sql`not ${t.deApertura} or not ${t.activa}`),
    uniqueIndex('chequeras_de_apertura_unica')
      .on(t.cuentaBancariaId, sql`coalesce(${t.serie}, '')`)
      .where(sql`${t.deApertura}`),
    politicaPorEmpresa(),
  ],
);

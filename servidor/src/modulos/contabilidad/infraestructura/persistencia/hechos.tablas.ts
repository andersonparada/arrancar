import { sql } from 'drizzle-orm';
import {
  type AnyPgColumn,
  check,
  date,
  index,
  pgPolicy,
  primaryKey,
  smallint,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';
import { empresaDeLaTransaccion, rolAplicacion } from '../../../core/base-datos/columnas.js';
import { registroDeEventos } from '../../../core/compartido/infraestructura/persistencia/registro-de-eventos.tablas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { ESTADOS_DE_HECHO, type EstadoDeHecho } from '../../dominio/hechos/estado-de-hecho.js';
import type { AvisoDelHecho } from '../../dominio/hechos/plan-de-hecho.js';
import { esquemaContabilidad } from './esquema.tablas.js';

const enSql = (valores: readonly string[]) => sql.raw(valores.map((valor) => `'${valor}'`).join(', '));
const delaEmpresa = sql.raw(`empresa_id = ${empresaDeLaTransaccion}`);

const AVISOS = [
  'nota_de_ejercicio_anterior',
  'soporte_de_ejercicio_anterior',
  'soporte_retirado_de_ejercicio_anterior',
] as const;
const avisoValido = (columna: AnyPgColumn) => sql`${columna} is null or ${columna} in (${enSql(AVISOS)})`;

/**
 * Lo que Contabilidad hizo con cada evento registrado (`docs/modulos/diseno-contabilidad.md` §5.7): la bandeja de
 * hechos. La llave `(empresa, evento)` hace idempotente el procesamiento. Nunca se borra: no hay política de `delete`.
 */
export const hechos = esquemaContabilidad.table(
  'hechos',
  {
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    eventoId: uuid()
      .notNull()
      .references(() => registroDeEventos.id),
    nombre: text().notNull(),
    fechaDelHecho: date({ mode: 'string' }).notNull(),
    estado: text().$type<EstadoDeHecho>().notNull(),
    errorCodigo: text(),
    errorDetalle: text(),
    /** Lo que el contador debe revisar; el cierre del mes lo recuerda. */
    avisoCodigo: text().$type<AvisoDelHecho>(),
    intentos: smallint().notNull().default(1),
    /** El `iniciada_en` vigente cuando el evento se procesó en línea: cuenta como posterior a armar (CT-ORI-h). */
    aperturaVista: timestamp({ withTimezone: true }),
    procesadoEn: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    primaryKey({ name: 'hechos_pkey', columns: [t.empresaId, t.eventoId] }),
    index('hechos_por_resolver_idx')
      .on(t.empresaId, t.estado, t.fechaDelHecho)
      .where(sql`${t.estado} in ('pendiente', 'con_error')`),
    index('hechos_con_aviso_idx')
      .on(t.empresaId, t.avisoCodigo)
      .where(sql`${t.avisoCodigo} is not null`),
    check('hechos_aviso_valido', avisoValido(t.avisoCodigo)),
    index('hechos_nombre_idx').on(t.empresaId, t.nombre, t.fechaDelHecho),
    check('hechos_estado_valido', sql`${t.estado} in (${enSql(ESTADOS_DE_HECHO)})`),
    check('hechos_error_segun_estado', sql`(${t.estado} = 'con_error') = (${t.errorCodigo} is not null)`),
    check('hechos_intentos_positivos', sql`${t.intentos} >= 1`),
    pgPolicy('leer_en_la_empresa', { as: 'permissive', for: 'select', to: rolAplicacion, using: delaEmpresa }),
    pgPolicy('agregar_en_la_empresa', { as: 'permissive', for: 'insert', to: rolAplicacion, withCheck: delaEmpresa }),
    pgPolicy('cambiar_en_la_empresa', {
      as: 'permissive',
      for: 'update',
      to: rolAplicacion,
      using: delaEmpresa,
      withCheck: delaEmpresa,
    }),
  ],
);

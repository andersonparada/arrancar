import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  date,
  foreignKey,
  index,
  primaryKey,
  smallint,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
  type AnyPgColumn,
} from 'drizzle-orm/pg-core';
import { bytea } from '../../../core/base-datos/bytea.js';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { nombreNormalizado } from '../../../core/base-datos/nombre-normalizado.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { datosDelEmisor } from './datos-del-emisor.tablas.js';
import { esquemaFacturacionFel } from './esquema.tablas.js';

type Columnas = Record<
  'nombre' | 'certificador' | 'uso' | 'esDePractica' | 'estado' | 'nitDelEmisor' | 'detenidaEn' | 'motivoDeDetencion',
  AnyPgColumn
>;

function reglasDeLaConexion(t: Columnas) {
  return [
    check('conexiones_nombre', sql`char_length(${t.nombre}) between 1 and 80`),
    check('conexiones_certificador', sql`${t.certificador} ~ '^[a-z][a-z0-9-]{1,30}$'`),
    check('conexiones_uso', sql`${t.uso} in ('operacion', 'pruebas')`),
    check('conexiones_estado', sql`${t.estado} in ('borrador', 'activa', 'solo_consulta', 'cerrada')`),
    check('conexiones_nit', sql`char_length(${t.nitDelEmisor}) between 1 and 20`),
    check(
      'conexiones_nit_al_activar',
      sql`${t.estado} not in ('activa', 'solo_consulta') or ${t.nitDelEmisor} is not null`,
    ),
    check('conexiones_simulador_en_practica', sql`(${t.certificador} = 'simulador') = ${t.esDePractica}`),
    check(
      'conexiones_motivo_de_detencion',
      sql`${t.motivoDeDetencion} in ('credencial', 'restauracion', 'nit', 'a_mano')`,
    ),
    check('conexiones_detencion_completa', sql`(${t.detenidaEn} is null) = (${t.motivoDeDetencion} is null)`),
  ];
}

/** La relación de una empresa con su certificador. No se borra: se cierra. */
export const conexiones = esquemaFacturacionFel.table(
  'conexiones',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    nombre: text().notNull(),
    certificador: text().notNull(),
    uso: text().notNull(),
    esDePractica: boolean().notNull(),
    estado: text().notNull().default('borrador'),
    nitDelEmisor: text(),
    detenidaEn: timestamp({ withTimezone: true }),
    motivoDeDetencion: text(),
    probadaEn: timestamp({ withTimezone: true }),
    resultadoDeLaPrueba: text(),
    fechaDelContrato: date(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    foreignKey({
      name: 'conexiones_emisor_fk',
      columns: [t.empresaId, t.esDePractica],
      foreignColumns: [datosDelEmisor.empresaId, datosDelEmisor.esDePractica],
    }),
    unique('conexiones_id_empresa_unico').on(t.id, t.empresaId),
    unique('conexiones_id_empresa_uso_unico').on(t.id, t.empresaId, t.uso),
    uniqueIndex('conexiones_nombre_unico').on(t.empresaId, nombreNormalizado(t.nombre)),
    index('conexiones_estado_idx').on(t.empresaId, t.estado),
    ...reglasDeLaConexion(t),
    politicaPorEmpresa(),
  ],
);

/** Las credenciales de una conexión, cifradas con una llave que no está en la base. */
export const credenciales = esquemaFacturacionFel.table(
  'credenciales',
  {
    conexionId: uuid().notNull(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    campo: text().notNull(),
    cifrado: bytea().notNull(),
    iv: bytea().notNull(),
    versionDeClave: smallint().notNull(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    primaryKey({ name: 'credenciales_pk', columns: [t.conexionId, t.campo] }),
    foreignKey({
      name: 'credenciales_conexion_fk',
      columns: [t.conexionId, t.empresaId],
      foreignColumns: [conexiones.id, conexiones.empresaId],
    }),
    index('credenciales_empresa_idx').on(t.empresaId),
    politicaPorEmpresa(),
  ],
);

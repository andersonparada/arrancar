import { sql } from 'drizzle-orm';
import { boolean, check, date, integer, jsonb, numeric, pgPolicy, primaryKey, text } from 'drizzle-orm/pg-core';
import { timestamp, uuid } from 'drizzle-orm/pg-core';
import {
  autoria,
  idPrimario,
  marcasDeTiempo,
  politicaPorEmpresa,
  rolAplicacion,
  usuarioDeLaTransaccion,
} from '../../../core/base-datos/columnas.js';
import type * as datos from '../../dominio/dias-de-cuadrilla/datos-del-dia.js';
import {
  asistenciasDelDia,
  deLaEmpresa,
  diasDeCuadrilla,
  politicasDelDia,
  ubicacionDelDia,
} from './dias-de-cuadrilla.tablas.js';
import { llaveAlDia } from './dias.restricciones.js';
import { esquemaPlanilla } from './esquema-planilla.tablas.js';
import { reglasDeRevision } from './revisiones-del-dia.restricciones.js';
import { llaveALaAsistencia, llaveALaNovedad } from './tarjetas-del-dia.llaves.js';

/** Lo que la oficina debe atender de una persona en un día (§7.5); las crea PL-DIA-5b. */
export const revisionesDelDia = esquemaPlanilla.table(
  'revisiones_del_dia',
  {
    id: idPrimario(),
    ...ubicacionDelDia(),
    asistenciaId: uuid().notNull(),
    trabajadorId: uuid().notNull(),
    causa: text().$type<datos.CausaDeRevision>().notNull(),
    horas: numeric({ precision: 5, scale: 2 }),
    estado: text().$type<datos.EstadoDeRevision>().notNull().default('pendiente'),
    atencion: text().$type<datos.AtencionDeRevision>(),
    atendidaEn: timestamp({ withTimezone: true }),
    atendidaPor: uuid(),
    motivo: text(),
    novedadId: uuid(),
    bajoLoDeLey: boolean().notNull().default(false),
    vigente: boolean().notNull().default(true),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    ...reglasDeRevision(t),
    llaveAlDia('revisiones_del_dia_dia_fk', t, diasDeCuadrilla),
    llaveALaAsistencia('revisiones_del_dia_asistencia_fk', t, asistenciasDelDia),
    llaveALaNovedad('revisiones_del_dia_novedad_fk', t),
    ...politicasDelDia(),
  ],
);

const soloDelUsuario = sql.raw(`usuario_id = ${usuarioDeLaTransaccion}`);

/**
 * Lo que alguien no terminó de escribir (§7.6; lo usa PL-DIA-5b). No es un registro: es la única tabla del día que se
 * borra, y cada quien ve solo la suya.
 */
export const borradoresDelDia = esquemaPlanilla.table(
  'borradores_del_dia',
  {
    empresaId: deLaEmpresa(),
    usuarioId: uuid().notNull(),
    cuadrillaId: uuid().notNull(),
    localidadId: uuid().notNull(),
    fecha: date({ mode: 'string' }).notNull(),
    contenido: jsonb().notNull(),
    versionBase: integer(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    primaryKey({ columns: [t.empresaId, t.usuarioId, t.cuadrillaId, t.localidadId, t.fecha] }),
    check('borradores_del_dia_tamano', sql`octet_length(${t.contenido}::text) <= 65536`),
    politicaPorEmpresa(),
    pgPolicy('borradores_del_dia_del_usuario', {
      as: 'restrictive',
      for: 'all',
      to: rolAplicacion,
      using: soloDelUsuario,
      withCheck: soloDelUsuario,
    }),
  ],
);

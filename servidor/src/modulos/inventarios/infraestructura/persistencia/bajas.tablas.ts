import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  date,
  foreignKey,
  index,
  numeric,
  text,
  timestamp,
  uuid,
  type AnyPgColumn,
} from 'drizzle-orm/pg-core';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { enSql } from '../../../core/base-datos/restricciones.js';
import { CLASES_DE_BAJA, type ClaseDeBaja } from '../../dominio/baja-por-facturar.js';
import { documentos } from './documentos.tablas.js';
import { esquemaInventarios } from './esquema.tablas.js';
import { empresaId } from './ligas.tablas.js';
import { movimientos } from './movimientos.tablas.js';

/** Bajas (ME-LLEGO §4.4): no se borran; solo cambian su vigencia y los datos de quién las deshizo. */
const columnasDeCierre = {
  id: idPrimario(),
  empresaId: empresaId(),
  movimientoId: uuid().notNull(),
  cantidad: numeric({ precision: 14, scale: 4 }).notNull(),
  monto: numeric({ precision: 14, scale: 2 }).notNull(),
  claseDeBaja: text().$type<ClaseDeBaja>().notNull(),
  motivo: text().notNull(),
  soporte: text().notNull(),
  fecha: date().notNull(),
  /** La rebaja del costo de una bonificación; nulo en las demás. */
  documentoDeAjusteId: uuid(),
  vigente: boolean().default(true).notNull(),
  deshechoEn: timestamp({ withTimezone: true }),
  deshechoPor: uuid(),
  motivoDeDeshacer: text(),
  /** La de la solicitud: sus renglones la comparten. */
  claveDeIdempotencia: uuid(),
  hashDelContenido: text(),
  ...marcasDeTiempo,
  ...autoria,
};

type ColumnasDeCierre = Record<keyof typeof columnasDeCierre, AnyPgColumn>;

const reglasDeCierre = (t: ColumnasDeCierre) => [
  check('cierres_por_facturar_montos', sql`${t.cantidad} > 0 and ${t.monto} >= 0`),
  check('cierres_por_facturar_clase', sql`${t.claseDeBaja} in (${enSql(CLASES_DE_BAJA)})`),
  check(
    'cierres_por_facturar_clave_con_huella',
    sql`(${t.claveDeIdempotencia} is null) = (${t.hashDelContenido} is null)`,
  ),
  check(
    'cierres_por_facturar_textos',
    sql`char_length(btrim(${t.motivo})) between 1 and 300 and char_length(btrim(${t.soporte})) between 1 and 150`,
  ),
  check(
    'cierres_por_facturar_deshecho_completo',
    sql`(not ${t.vigente}) = (${t.deshechoEn} is not null and ${t.deshechoPor} is not null and ${t.motivoDeDeshacer} is not null)`,
  ),
];

/** Lo que nunca se facturará y se quitó de la deuda por facturar. */
export const cierresDeEntradasPorFacturar = esquemaInventarios.table(
  'cierres_de_entradas_por_facturar',
  columnasDeCierre,
  (t) => [
    foreignKey({
      name: 'cierres_por_facturar_movimiento_fk',
      columns: [t.movimientoId, t.empresaId],
      foreignColumns: [movimientos.id, movimientos.empresaId],
    }),
    foreignKey({
      name: 'cierres_por_facturar_ajuste_fk',
      columns: [t.documentoDeAjusteId, t.empresaId],
      foreignColumns: [documentos.id, documentos.empresaId],
    }),
    index('cierres_por_facturar_movimiento_idx')
      .on(t.movimientoId)
      .where(sql`${t.vigente}`),
    index('cierres_por_facturar_clave_idx')
      .on(t.empresaId, t.creadoPor, t.claveDeIdempotencia)
      .where(sql`${t.claveDeIdempotencia} is not null`),
    ...reglasDeCierre(t),
    politicaPorEmpresa(),
  ],
);

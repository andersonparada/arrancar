import { pgSchema, smallint, text, timestamp } from 'drizzle-orm/pg-core';
import { autoria } from '../../../core/base-datos/columnas.js';

export const esquemaPlanilla = pgSchema('planilla');

/**
 * Columnas comunes de las tablas de la instalación que solo crecen y solo soporte agrega: la versión (una cifra mal
 * cargada se corrige con otra fila de la misma vigencia y versión mayor), su fuente y quién la cargó.
 * Sin `actualizado_*`: nada se actualiza.
 */
export const columnasDeVigencia = {
  version: smallint().notNull(),
  fuente: text().notNull(),
  creadoEn: timestamp({ withTimezone: true }).notNull().defaultNow(),
  creadoPor: autoria.creadoPor,
};

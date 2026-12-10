import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  date,
  foreignKey,
  index,
  integer,
  numeric,
  text,
  unique,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { politicaPorPadreConAlcance } from '../../../core/base-datos/alcance.js';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { enSql, textoRecortado } from '../../../core/base-datos/restricciones.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { METODOS_DE_PESAJE, type MetodoDePesaje } from '../../dominio/pesaje.js';
import { esquemaGanaderia } from './esquema.tablas.js';
import { colgandoDelAnimal } from './historial-de-animal.restricciones.js';
import { jornadas } from './jornadas.tablas.js';
import { lotes } from './lotes.tablas.js';

/**
 * El peso de un animal en un día (`diseno-ganaderia.md` §5.11). Un pesaje por animal y día: corregirlo es editarlo.
 * `clave_de_captura` (uuid del cliente) hace idempotente el reintento con mala señal. Se lee y escribe con la seguridad
 * por empresa y por la finca del animal (política de padre).
 */
export const pesajes = esquemaGanaderia.table(
  'pesajes',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    animalId: uuid().notNull(),
    fecha: date().notNull(),
    pesoKg: numeric({ precision: 7, scale: 2 }).notNull(),
    metodo: text().$type<MetodoDePesaje>().notNull(),
    condicionCorporal: numeric({ precision: 2, scale: 1 }),
    jornadaId: uuid(),
    esAlDestete: boolean().default(false).notNull(),
    claveDeCaptura: uuid(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    ...colgandoDelAnimal('pesajes', t),
    foreignKey({
      name: 'pesajes_jornada_fk',
      columns: [t.jornadaId, t.empresaId],
      foreignColumns: [jornadas.id, jornadas.empresaId],
    }),
    unique('pesajes_animal_fecha_unico').on(t.animalId, t.fecha),
    uniqueIndex('pesajes_clave_de_captura_unica')
      .on(t.empresaId, t.claveDeCaptura)
      .where(sql`${t.claveDeCaptura} is not null`),
    index('pesajes_animal_idx').on(t.animalId, t.fecha.desc()),
    index('pesajes_jornada_idx')
      .on(t.jornadaId)
      .where(sql`${t.jornadaId} is not null`),
    check('pesajes_peso_positivo', sql`${t.pesoKg} > 0`),
    check('pesajes_metodo_valido', sql`${t.metodo} in (${enSql(METODOS_DE_PESAJE)})`),
    check(
      'pesajes_condicion_corporal_rango',
      sql`${t.condicionCorporal} is null or ${t.condicionCorporal} between 1 and 5`,
    ),
  ],
);

/**
 * El peso de un grupo de cabezas de un lote en un día (`diseno-ganaderia.md` §5.11 y §22.4): `cabezas_pesadas` pueden ser
 * todas las del lote o una muestra; el promedio sale de ellas. Se lee y escribe con la seguridad por empresa y por la
 * finca del lote (política de padre).
 */
export const pesajesDeLote = esquemaGanaderia.table(
  'pesajes_de_lote',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    loteId: uuid().notNull(),
    fecha: date().notNull(),
    cabezasPesadas: integer().notNull(),
    pesoTotalKg: numeric({ precision: 10, scale: 2 }).notNull(),
    observaciones: text(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    foreignKey({
      name: 'pesajes_de_lote_lote_fk',
      columns: [t.loteId, t.empresaId],
      foreignColumns: [lotes.id, lotes.empresaId],
    }),
    unique('pesajes_de_lote_lote_fecha_unico').on(t.loteId, t.fecha),
    check('pesajes_de_lote_cabezas_positivas', sql`${t.cabezasPesadas} > 0`),
    check('pesajes_de_lote_peso_positivo', sql`${t.pesoTotalKg} > 0`),
    check('pesajes_de_lote_observaciones_largo', textoRecortado(t.observaciones, 300)),
    politicaPorEmpresa(),
    politicaPorPadreConAlcance({ padre: 'ganaderia.lotes', hija: 'pesajes_de_lote', columna: 'lote_id' }),
  ],
);

import { sql } from 'drizzle-orm';
import {
  boolean,
  date,
  index,
  integer,
  numeric,
  text,
  timestamp,
  uniqueIndex,
  unique,
  uuid,
} from 'drizzle-orm/pg-core';
import { politicaPorPadreConAlcance } from '../../../core/base-datos/alcance.js';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import type { CausaDeBaja, EstadoDeRegistro, TipoDeBaja } from '../../dominio/tipos-de-salida.js';
import { llavesDeBaja, reglasDeBaja } from './bajas.restricciones.js';
import { esquemaGanaderia } from './esquema.tablas.js';

/**
 * Las salidas del hato (`diseno-ganaderia.md` §5.17). En la fase 1 cada baja es de un animal; las columnas `lote_id`,
 * `cabezas` y `categoria` dejan lista la de N cabezas de un lote (fase 2, §22.4): exactamente uno de `animal_id` y
 * `lote_id`. `retiro_forzado` lo marca solo el caso de uso al aceptar el forzado (con auditoría `autorizar`). Nunca se
 * borra: se anula con su anulación completa. Se ve y se escribe con la finca del animal (o del lote): dos políticas de
 * padre opcionales, restrictivas, que valen juntas.
 */
export const bajas = esquemaGanaderia.table(
  'bajas',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    animalId: uuid(),
    loteId: uuid(),
    cabezas: integer().default(1).notNull(),
    categoria: text(),
    fecha: date().notNull(),
    tipo: text().$type<TipoDeBaja>().notNull(),
    ventaId: uuid(),
    causa: text().$type<CausaDeBaja>(),
    detalleDeCausa: text(),
    pesoKg: numeric({ precision: 7, scale: 2 }),
    retiroForzado: boolean().default(false).notNull(),
    estado: text().$type<EstadoDeRegistro>().default('vigente').notNull(),
    anuladoEn: timestamp({ withTimezone: true }),
    anuladoPor: uuid(),
    motivoDeAnulacion: text(),
    observaciones: text(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    ...llavesDeBaja(t),
    ...reglasDeBaja(t),
    unique('bajas_id_empresa_unico').on(t.id, t.empresaId),
    uniqueIndex('bajas_animal_vigente_unico')
      .on(t.animalId)
      .where(sql`${t.estado} = 'vigente'`),
    index('bajas_movimiento_idx')
      .on(t.empresaId, t.fecha, t.tipo)
      .where(sql`${t.estado} = 'vigente'`),
    index('bajas_venta_idx')
      .on(t.ventaId)
      .where(sql`${t.ventaId} is not null`),
    index('bajas_lote_idx')
      .on(t.loteId)
      .where(sql`${t.loteId} is not null`),
    politicaPorEmpresa(),
    politicaPorPadreConAlcance({ padre: 'ganaderia.animales', hija: 'bajas', columna: 'animal_id', opcional: true }),
    politicaPorPadreConAlcance({ padre: 'ganaderia.lotes', hija: 'bajas', columna: 'lote_id', opcional: true }),
  ],
);

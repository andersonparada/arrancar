import { sql } from 'drizzle-orm';
import { date, foreignKey, index, integer, numeric, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { politicaPorPadreConAlcance } from '../../../core/base-datos/alcance.js';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { localidades } from '../../../empresas/infraestructura/persistencia/localidades.tablas.js';
import type { EstadoDeRegistro } from '../../dominio/tipos-de-salida.js';
import { esquemaGanaderia } from './esquema.tablas.js';
import { lotes } from './lotes.tablas.js';
import { reglasDeRegistroDiario } from './registros-diarios.reglas.js';

/**
 * Lo que se anota de un lote por cabezas en una recogida: huevos, alimento y observaciones (`planes-2026-12-26/GAN-HC.md`
 * §2.2). Puede haber varias el mismo día y se suman. Las muertes viven en el libro, con la misma clave de captura. No se
 * borra: se anula. Se ve y se escribe por empresa y por la finca de hoy del lote.
 */
export const registrosDiarios = esquemaGanaderia.table(
  'registros_diarios',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    loteId: uuid().notNull(),
    localidadId: uuid().notNull(),
    fecha: date().notNull(),
    huevosBuenos: integer(),
    huevosSucios: integer(),
    huevosRotos: integer(),
    alimentoKg: numeric({ precision: 12, scale: 2 }),
    observaciones: text(),
    claveDeCaptura: uuid().notNull(),
    estado: text().$type<EstadoDeRegistro>().default('vigente').notNull(),
    anuladoEn: timestamp({ withTimezone: true }),
    anuladoPor: uuid(),
    motivoDeAnulacion: text(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    foreignKey({
      name: 'registros_diarios_lote_fk',
      columns: [t.loteId, t.empresaId],
      foreignColumns: [lotes.id, lotes.empresaId],
    }),
    foreignKey({
      name: 'registros_diarios_localidad_fk',
      columns: [t.localidadId, t.empresaId],
      foreignColumns: [localidades.id, localidades.empresaId],
    }),
    uniqueIndex('registros_diarios_clave_unica').on(t.empresaId, t.claveDeCaptura),
    index('registros_diarios_lote_idx')
      .on(t.loteId, t.fecha)
      .where(sql`${t.estado} = 'vigente'`),
    index('registros_diarios_fecha_idx')
      .on(t.empresaId, t.fecha)
      .where(sql`${t.estado} = 'vigente'`),
    index('registros_diarios_localidad_idx').on(t.localidadId),
    ...reglasDeRegistroDiario(t),
    politicaPorEmpresa(),
    politicaPorPadreConAlcance({ padre: 'ganaderia.lotes', hija: 'registros_diarios', columna: 'lote_id' }),
  ],
);

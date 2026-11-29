import { sql } from 'drizzle-orm';
import { check, date, foreignKey, index, integer, numeric, text, timestamp, unique, uuid } from 'drizzle-orm/pg-core';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import type { ClaseDeDeterioro, EstadoDeDeterioro } from '../../dominio/deterioro.js';
import { articulos } from './articulos.tablas.js';
import { esquemaInventarios } from './esquema.tablas.js';

/**
 * La estimación contable de deterioro a valor neto realizable de un artículo y su reversión (§5.20, INV-P10). Vive fuera
 * del kardex: no toca `movimientos` ni `saldos_de_articulos`, así que el costo fiscal sigue igual (ISR art. 41). Es de la
 * empresa entera (no por bodega). La anulación es completa y deja su motivo.
 */
export const deterioros = esquemaInventarios.table(
  'deterioros',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    numero: integer().notNull(),
    /** El último día de un mes. */
    fecha: date({ mode: 'string' }).notNull(),
    articuloId: uuid().notNull(),
    clase: text().$type<ClaseDeDeterioro>().notNull(),
    monto: numeric({ precision: 14, scale: 2 }).notNull(),
    /** El cálculo que sustenta el monto: cantidad evaluada y valor neto realizable por unidad base. */
    cantidadEvaluada: numeric({ precision: 16, scale: 4 }).notNull(),
    valorNetoRealizableUnitario: numeric({ precision: 15, scale: 6 }).notNull(),
    motivo: text().notNull(),
    estado: text().$type<EstadoDeDeterioro>().notNull().default('vigente'),
    anuladoEn: timestamp({ withTimezone: true }),
    anuladoPor: uuid(),
    motivoDeAnulacion: text(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    foreignKey({
      name: 'deterioros_articulo_fk',
      columns: [t.articuloId, t.empresaId],
      foreignColumns: [articulos.id, articulos.empresaId],
    }),
    unique('deterioros_numero_unico').on(t.empresaId, t.numero),
    index('deterioros_articulo_fecha_idx').on(t.articuloId, t.fecha),
    check('deterioros_numero_positivo', sql`${t.numero} > 0`),
    check('deterioros_clase', sql`${t.clase} in ('deterioro', 'reversion')`),
    check('deterioros_estado', sql`${t.estado} in ('vigente', 'anulado')`),
    check('deterioros_monto_positivo', sql`${t.monto} > 0`),
    check('deterioros_cantidad_no_negativa', sql`${t.cantidadEvaluada} >= 0`),
    check('deterioros_vnr_no_negativo', sql`${t.valorNetoRealizableUnitario} >= 0`),
    check('deterioros_motivo_largo', sql`char_length(btrim(${t.motivo})) between 1 and 500`),
    check(
      'deterioros_anulacion_completa',
      sql`(${t.estado} = 'anulado') = (${t.anuladoEn} is not null and ${t.anuladoPor} is not null and ${t.motivoDeAnulacion} is not null)`,
    ),
    check(
      'deterioros_motivo_de_anulacion_largo',
      sql`${t.motivoDeAnulacion} is null or char_length(btrim(${t.motivoDeAnulacion})) between 1 and 300`,
    ),
    politicaPorEmpresa(),
  ],
);

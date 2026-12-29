import { sql } from 'drizzle-orm';
import {
  check,
  date,
  foreignKey,
  index,
  numeric,
  text,
  timestamp,
  unique,
  uuid,
  type AnyPgColumn,
} from 'drizzle-orm/pg-core';
import { politicaPorPadreConAlcance } from '../../../core/base-datos/alcance.js';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { textoRecortado } from '../../../core/base-datos/restricciones.js';
import type { ContrapartidaDeDiferencia } from '../../../core/contratos/produccion-costos.contratos.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { documentos } from '../../../inventarios/infraestructura/persistencia/documentos.tablas.js';
import { movimientos } from '../../../inventarios/infraestructura/persistencia/movimientos.tablas.js';
import { esquemaProduccion } from './esquema.tablas.js';
import { ordenes } from './ordenes.tablas.js';

const empresaId = () =>
  uuid()
    .notNull()
    .references(() => empresas.id, { onDelete: 'cascade' });

type ColumnasComunes = Record<'empresaId' | 'ordenId', AnyPgColumn>;

const llaveDeOrden = (nombre: string, t: ColumnasComunes) =>
  foreignKey({ name: nombre, columns: [t.ordenId, t.empresaId], foreignColumns: [ordenes.id, ordenes.empresaId] });

/** Cada vez que se puso al día el costo de lo que entró de un lote (`PRODUCCION.md` §6.5). */
export const actualizacionesDeCosto = esquemaProduccion.table(
  'actualizaciones_de_costo',
  {
    id: idPrimario(),
    empresaId: empresaId(),
    ordenId: uuid().notNull(),
    fecha: date({ mode: 'string' }).notNull(),
    monto: numeric({ precision: 14, scale: 2 }).notNull(),
    absorbido: numeric({ precision: 14, scale: 2 }).notNull(),
    aResultados: numeric({ precision: 14, scale: 2 }).notNull(),
    documentoDeAjusteId: uuid().notNull(),
    estado: text().$type<'vigente' | 'anulada'>().notNull().default('vigente'),
    anuladoEn: timestamp({ withTimezone: true }),
    anuladoPor: uuid(),
    motivoDeAnulacion: text(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    unique('actualizaciones_de_costo_id_empresa_unico').on(t.id, t.empresaId),
    llaveDeOrden('actualizaciones_de_costo_orden_fk', t).onDelete('cascade'),
    foreignKey({
      name: 'actualizaciones_de_costo_documento_fk',
      columns: [t.documentoDeAjusteId, t.empresaId],
      foreignColumns: [documentos.id, documentos.empresaId],
    }),
    check('actualizaciones_de_costo_estado_valido', sql`${t.estado} in ('vigente', 'anulada')`),
    check('actualizaciones_de_costo_monto_valido', sql`${t.monto} <> 0`),
    check(
      'actualizaciones_de_costo_anulacion_completa',
      sql`(${t.estado} = 'anulada') = (${t.anuladoEn} is not null) and (${t.anuladoEn} is not null) = (${t.anuladoPor} is not null) and (${t.anuladoPor} is not null) = (${t.motivoDeAnulacion} is not null)`,
    ),
    check('actualizaciones_de_costo_motivo_valido', textoRecortado(t.motivoDeAnulacion, 300)),
    index('actualizaciones_de_costo_orden_idx').on(t.ordenId),
    politicaPorEmpresa(),
    politicaPorPadreConAlcance({ padre: 'produccion.ordenes', hija: 'actualizaciones_de_costo', columna: 'orden_id' }),
  ],
);

const columnasDeDiferencia = {
  id: idPrimario(),
  empresaId: empresaId(),
  ordenId: uuid().notNull(),
  /** Nulo: la anotó el propio lote al guardarse. */
  eventoId: uuid(),
  movimientoId: uuid().notNull(),
  documentoDeCostoId: uuid(),
  /** La del hecho que cambió el costo, nunca antes del lote. */
  fecha: date({ mode: 'string' }).notNull(),
  monto: numeric({ precision: 14, scale: 2 }).notNull(),
  contrapartida: text().$type<ContrapartidaDeDiferencia>().notNull(),
  /** Nulo mientras espera que la pongan al día. */
  actualizacionId: uuid(),
  ...marcasDeTiempo,
  ...autoria,
};

type ColumnasDeDiferencia = Record<keyof typeof columnasDeDiferencia, AnyPgColumn>;

const llavesDeDiferencia = (t: ColumnasDeDiferencia) => [
  llaveDeOrden('diferencias_de_costo_orden_fk', t).onDelete('cascade'),
  foreignKey({
    name: 'diferencias_de_costo_movimiento_fk',
    columns: [t.movimientoId, t.empresaId],
    foreignColumns: [movimientos.id, movimientos.empresaId],
  }),
  foreignKey({
    name: 'diferencias_de_costo_documento_fk',
    columns: [t.documentoDeCostoId, t.empresaId],
    foreignColumns: [documentos.id, documentos.empresaId],
  }),
  foreignKey({
    name: 'diferencias_de_costo_actualizacion_fk',
    columns: [t.actualizacionId, t.empresaId],
    foreignColumns: [actualizacionesDeCosto.id, actualizacionesDeCosto.empresaId],
  }),
];

/**
 * Lo que cambió el costo de lo que un lote consumió. La anota una función `security definer`: quien registra la compra
 * puede no ver las bodegas del lote, por eso solo lleva la política de empresa.
 */
export const diferenciasDeCosto = esquemaProduccion.table('diferencias_de_costo', columnasDeDiferencia, (t) => [
  ...llavesDeDiferencia(t),
  unique('diferencias_de_costo_evento_unico').on(t.eventoId, t.movimientoId, t.documentoDeCostoId).nullsNotDistinct(),
  check('diferencias_de_costo_monto_valido', sql`${t.monto} <> 0`),
  check('diferencias_de_costo_contrapartida_valida', sql`${t.contrapartida} in ('inventario', 'variacion')`),
  index('diferencias_de_costo_orden_idx').on(t.ordenId),
  index('diferencias_de_costo_movimiento_idx').on(t.movimientoId),
  index('diferencias_de_costo_documento_idx')
    .on(t.documentoDeCostoId)
    .where(sql`${t.documentoDeCostoId} is not null`),
  index('diferencias_de_costo_actualizacion_idx').on(t.actualizacionId),
  politicaPorEmpresa(),
]);

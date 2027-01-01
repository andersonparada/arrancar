import { sql } from 'drizzle-orm';
import {
  boolean,
  date,
  foreignKey,
  index,
  numeric,
  smallint,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
  type AnyPgColumn,
} from 'drizzle-orm/pg-core';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { archivos } from '../../../core/archivos/infraestructura/persistencia/archivos.tablas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import type { CausaDeAjuste } from '../../dominio/ajuste.js';
import type { RazonSinFactura, ResolucionDeFactura } from '../../dominio/factura-del-faltante.js';
import { ajustes } from './ajustes.tablas.js';
import { reglasDeLineaDeAjuste } from './ajustes.reglas.js';
import { articulos } from './articulos.tablas.js';
import { esquemaInventarios } from './esquema.tablas.js';
import { reglasDeFacturaDelFaltante } from './factura-del-faltante.reglas.js';
import { lotes } from './lotes.tablas.js';
import { movimientos } from './movimientos.tablas.js';

type Columnas = Record<
  | 'id'
  | 'empresaId'
  | 'ajusteId'
  | 'orden'
  | 'articuloId'
  | 'loteId'
  | 'movimientoDeOrigenId'
  | 'movimientoId'
  | 'soporteArchivoId'
  | 'conSoporte',
  AnyPgColumn
>;

/** Las llaves compuestas con la empresa: ajuste, artículo y lote. */
const llaves = (t: Columnas) => [
  foreignKey({
    name: 'lineas_de_ajuste_ajuste_fk',
    columns: [t.ajusteId, t.empresaId],
    foreignColumns: [ajustes.id, ajustes.empresaId],
  }),
  foreignKey({
    name: 'lineas_de_ajuste_articulo_fk',
    columns: [t.articuloId, t.empresaId],
    foreignColumns: [articulos.id, articulos.empresaId],
  }),
  foreignKey({
    name: 'lineas_de_ajuste_lote_fk',
    columns: [t.loteId, t.empresaId],
    foreignColumns: [lotes.id, lotes.empresaId],
  }),
];

/** La salida que corrige un error de registro y el archivo del soporte. */
const llavesDeOrigen = (t: Columnas) => [
  foreignKey({
    name: 'lineas_de_ajuste_origen_fk',
    columns: [t.movimientoDeOrigenId, t.empresaId],
    foreignColumns: [movimientos.id, movimientos.empresaId],
  }),
  foreignKey({
    name: 'lineas_de_ajuste_movimiento_fk',
    columns: [t.movimientoId, t.empresaId],
    foreignColumns: [movimientos.id, movimientos.empresaId],
  }),
  foreignKey({
    name: 'lineas_de_ajuste_soporte_fk',
    columns: [t.soporteArchivoId, t.empresaId],
    foreignColumns: [archivos.id, archivos.empresaId],
  }),
];

const indices = (t: Columnas) => [
  unique('lineas_de_ajuste_orden_unico').on(t.ajusteId, t.orden),
  unique('lineas_de_ajuste_id_empresa_unico').on(t.id, t.empresaId),
  index('lineas_de_ajuste_articulo_idx').on(t.articuloId),
  index('lineas_de_ajuste_lote_idx')
    .on(t.loteId)
    .where(sql`${t.loteId} is not null`),
  index('lineas_de_ajuste_origen_idx')
    .on(t.movimientoDeOrigenId)
    .where(sql`${t.movimientoDeOrigenId} is not null`),
  uniqueIndex('lineas_de_ajuste_movimiento_unico')
    .on(t.movimientoId)
    .where(sql`${t.movimientoId} is not null`),
  /** Las líneas de una merma por venta anulada comparten el acta: nacen con soporte, que ya no se cambia. */
  uniqueIndex('lineas_de_ajuste_soporte_unico')
    .on(t.soporteArchivoId)
    .where(sql`${t.soporteArchivoId} is not null and ${t.conSoporte} is not true`),
  index('lineas_de_ajuste_soporte_idx')
    .on(t.soporteArchivoId)
    .where(sql`${t.soporteArchivoId} is not null`),
];

/**
 * Cada faltante o sobrante de un ajuste, con su causa y su soporte (§5.17). Se leen siempre unidas a su ajuste, que
 * lleva la seguridad por bodega. `costo_total` guarda, mientras el ajuste espera, el costo que escribió quien registró
 * un sobrante sin ninguna entrada de referencia; al aprobarse lo reemplaza el costo del movimiento.
 */
export const lineasDeAjuste = esquemaInventarios.table(
  'lineas_de_ajuste',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    ajusteId: uuid().notNull(),
    /** El lugar de la línea en el ajuste, como se escribió (desde 1). */
    orden: smallint().notNull(),
    articuloId: uuid().notNull(),
    loteId: uuid(),
    /** Con signo, en la unidad base del artículo: negativa es faltante, positiva es sobrante. */
    cantidad: numeric({ precision: 14, scale: 4 }).notNull(),
    causa: text().$type<CausaDeAjuste>().notNull(),
    /** Solo en `error_de_registro` (V-6): la salida que corrige. */
    movimientoDeOrigenId: uuid(),
    /** El número del acta o de la denuncia. */
    soporteNumero: text(),
    soporteArchivoId: uuid(),
    costoTotal: numeric({ precision: 14, scale: 2 }),
    requiereFactura: boolean().notNull().default(false),
    /** Se congela al aprobar: si el faltante tiene acta o denuncia (CT-INV). Nulo en sobrantes y sin aprobar. */
    conSoporte: boolean(),
    /** El movimiento que creó la línea al aprobar (CT-INV-b). */
    movimientoId: uuid(),
    /** El día en que se completó el soporte después de aprobar. */
    soporteCompletadoEl: date({ mode: 'string' }),
    /** La fecha del acta o de la denuncia. */
    soporteFecha: date({ mode: 'string' }),
    /** La respuesta a «Requiere factura»; nula en una línea marcada es «Pendiente». */
    facturaResolucion: text().$type<ResolucionDeFactura>(),
    serieFel: text(),
    numeroFel: text(),
    autorizacionFel: uuid(),
    sinFacturaPor: text().$type<RazonSinFactura>(),
    motivoSinFactura: text(),
    facturaResueltaEn: timestamp({ withTimezone: true }),
    facturaResueltaPor: uuid(),
    /** Solo en un error de registro que corrige un faltante: si este tenía soporte al aprobarlo. */
    origenConSoporte: boolean(),
    observacion: text(),
    /** Merma normal de un perecedero: el IVA lo confirma el contador (INV-MERMA). */
    ivaPorConfirmar: boolean().notNull().default(false),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    ...llaves(t),
    ...llavesDeOrigen(t),
    ...indices(t),
    ...reglasDeLineaDeAjuste(t),
    ...reglasDeFacturaDelFaltante(t),
    politicaPorEmpresa(),
  ],
);

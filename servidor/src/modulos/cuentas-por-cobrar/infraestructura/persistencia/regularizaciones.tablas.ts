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
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { cajas } from './cajas.tablas.js';
import { certificacionesFel } from './certificaciones-fel.tablas.js';
import { documentos as documentosDeLibro } from '../../../libro-de-ventas/infraestructura/persistencia/documentos.tablas.js';
import { columnasDeAnulacion, restriccionesDeAnulacion, type Cols } from './compartido.js';
import { esquemaCuentasPorCobrar } from './esquema.tablas.js';
import { formasDeVenta } from './formas-de-venta.tablas.js';
import { politicasDeLaRegularizacion, politicasDeSusVentas } from './politicas-de-regularizaciones.js';
import { ventas } from './ventas.tablas.js';

export const ORIGENES_DE_CERTIFICACION_DE_REGULARIZACION = ['regularizacion', 'venta_de_control'] as const;
export type OrigenDeCertificacionDeRegularizacion = (typeof ORIGENES_DE_CERTIFICACION_DE_REGULARIZACION)[number];

type T = Cols<
  | 'id'
  | 'empresaId'
  | 'cajaId'
  | 'formaId'
  | 'claseDeForma'
  | 'certificacionId'
  | 'documentoDeLibroId'
  | 'diaDeLasVentas'
  | 'ultimoDiaDeLasVentas'
  | 'diferencia'
  | 'motivoDeLaFacturaDelDia'
  | 'origenDeCertificacion'
  | 'anioDeNumero'
  | 'numero'
  | 'fecha'
  | 'total'
  | 'estado'
  | 'fechaDeAnulacion'
  | 'anuladoEn'
  | 'anuladoPor'
  | 'motivoDeAnulacion'
>;

const llaves = (t: T) => [
  foreignKey({
    name: 'regularizaciones_caja_fk',
    columns: [t.cajaId, t.empresaId],
    foreignColumns: [cajas.id, cajas.empresaId],
  }),
  foreignKey({
    name: 'regularizaciones_forma_fk',
    columns: [t.formaId, t.empresaId, t.claseDeForma],
    foreignColumns: [formasDeVenta.id, formasDeVenta.empresaId, formasDeVenta.clase],
  }),
  foreignKey({
    name: 'regularizaciones_certificacion_fk',
    columns: [t.certificacionId, t.empresaId, t.origenDeCertificacion],
    foreignColumns: [certificacionesFel.id, certificacionesFel.empresaId, certificacionesFel.origen],
  }),
  foreignKey({
    name: 'regularizaciones_documento_de_libro_fk',
    columns: [t.documentoDeLibroId, t.empresaId],
    foreignColumns: [documentosDeLibro.id, documentosDeLibro.empresaId],
  }),
];

const unicosEIndices = (t: T) => [
  unique('regularizaciones_id_empresa_unico').on(t.id, t.empresaId),
  unique('regularizaciones_numero_unico').on(t.empresaId, t.anioDeNumero, t.numero),
  unique('regularizaciones_certificacion_unica').on(t.certificacionId),
  index('regularizaciones_fecha_idx').on(t.empresaId, t.fecha),
  index('regularizaciones_caja_idx').on(t.cajaId),
  index('regularizaciones_forma_idx').on(t.formaId),
  index('regularizaciones_documento_de_libro_idx').on(t.documentoDeLibroId, t.empresaId),
  uniqueIndex('regularizaciones_documento_de_libro_vigente_unico')
    .on(t.documentoDeLibroId)
    .where(sql`${t.estado} = 'vigente'`),
];

/** La factura del día (D1-i): los días que cubre, todos de un mes, y el porqué de la diferencia con las ventas. */
const restriccionesDeLaFacturaDelDia = (t: T) => [
  // Solo ella junta ventas de varias cajas.
  check('regularizaciones_con_caja', sql`${t.cajaId} is not null or ${t.diaDeLasVentas} is not null`),
  check('regularizaciones_dias_completos', sql`num_nonnulls(${t.diaDeLasVentas}, ${t.ultimoDiaDeLasVentas}) in (0, 2)`),
  check(
    'regularizaciones_dias_validos',
    sql`${t.diaDeLasVentas} <= ${t.ultimoDiaDeLasVentas} and ${t.ultimoDiaDeLasVentas} <= ${t.fecha}
      and date_trunc('month', ${t.diaDeLasVentas}::timestamp) = date_trunc('month', ${t.ultimoDiaDeLasVentas}::timestamp)`,
  ),
  check(
    'regularizaciones_solo_del_dia',
    sql`${t.diaDeLasVentas} is not null or num_nonnulls(${t.diferencia}, ${t.motivoDeLaFacturaDelDia}) = 0`,
  ),
  check(
    'regularizaciones_diferencia_con_motivo',
    sql`coalesce(${t.diferencia}, 0) = 0 or ${t.motivoDeLaFacturaDelDia} is not null`,
  ),
];

const restricciones = (t: T) => [
  check('regularizaciones_forma_formal', sql`${t.claseDeForma} = 'formal'`),
  // La de una factura hecha fuera y registrada en el libro no tiene certificación ni forma de venta.
  check('regularizaciones_con_factura', sql`num_nonnulls(${t.certificacionId}, ${t.documentoDeLibroId}) >= 1`),
  check(
    'regularizaciones_certificacion_completa',
    sql`num_nonnulls(${t.certificacionId}, ${t.origenDeCertificacion}) in (0, 2)`,
  ),
  check('regularizaciones_forma_completa', sql`num_nonnulls(${t.formaId}, ${t.claseDeForma}) in (0, 2)`),
  check('regularizaciones_estado_valido', sql`${t.estado} in ('vigente', 'anulada')`),
  check('regularizaciones_total_positivo', sql`${t.total} > 0`),
  check(
    'regularizaciones_origen_de_certificacion_valido',
    sql`${t.origenDeCertificacion} in ('regularizacion', 'venta_de_control')`,
  ),
  check(
    'regularizaciones_fecha_de_anulacion_coherente',
    sql`(${t.estado} = 'anulada') = (${t.fechaDeAnulacion} is not null)`,
  ),
  ...restriccionesDeAnulacion('regularizaciones', t),
  ...restriccionesDeLaFacturaDelDia(t),
];

/**
 * Una regularización (§3.7, §9.11, §25.17): el DTE formal que cubre una o varias ventas de control de **una sola caja**
 * (salvo la factura del día, que junta las de un establecimiento). Un disparador cuida que sus ventas sean de esa caja.
 * Nace con su documento del Libro de ventas (VCJ-9) o con su certificación (transcrita o del certificador), que puede ser la de una venta de control con DTE externo
 * pero nunca la de una venta formal (el `origen` entra en la llave). La certificación y su origen no se actualizan.
 * Nunca se borra: se anula completa, con motivo. Que la suma de las ventas cuadre con el total lo cuida el dominio.
 */
export const regularizaciones = esquemaCuentasPorCobrar.table(
  'regularizaciones',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    numero: integer().notNull(),
    anioDeNumero: integer().notNull(),
    /** Nula solo en la factura del día que junta ventas de varias cajas. */
    cajaId: uuid(),
    formaId: uuid(),
    claseDeForma: text().$type<'formal'>().default('formal'),
    fecha: date().notNull(),
    total: numeric({ precision: 14, scale: 2 }).notNull(),
    certificacionId: uuid(),
    origenDeCertificacion: text().$type<OrigenDeCertificacionDeRegularizacion>().default('regularizacion'),
    documentoDeLibroId: uuid(),
    diaDeLasVentas: date(),
    ultimoDiaDeLasVentas: date(),
    /** Total de la factura menos la suma de las ventas. */
    diferencia: numeric({ precision: 14, scale: 2 }),
    motivoDeLaFacturaDelDia: text(),
    estado: text().$type<'vigente' | 'anulada'>().notNull().default('vigente'),
    fechaDeAnulacion: date(),
    ...columnasDeAnulacion(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    ...llaves(t),
    ...unicosEIndices(t),
    ...restricciones(t),
    politicaPorEmpresa(),
    ...politicasDeLaRegularizacion(),
  ],
);

type VentaT = Cols<'empresaId' | 'regularizacionId' | 'ventaId' | 'cajaId'>;

const llavesDeVenta = (t: VentaT) => [
  foreignKey({
    name: 'regularizacion_ventas_regularizacion_fk',
    columns: [t.regularizacionId, t.empresaId],
    foreignColumns: [regularizaciones.id, regularizaciones.empresaId],
  }),
  foreignKey({
    name: 'regularizacion_ventas_venta_fk',
    columns: [t.ventaId, t.cajaId, t.empresaId],
    foreignColumns: [ventas.id, ventas.cajaId, ventas.empresaId],
  }),
];

/**
 * Qué venta de control cubre una regularización y por cuánto. Una venta se regulariza entera (`monto` es su total, lo
 * cuida el dominio) y, mientras la regularización viva, solo en una: la base lo impide con el único parcial. Al anular
 * la regularización, sus filas pasan a `vigente = false` y la venta puede regularizarse de nuevo.
 */
export const regularizacionVentas = esquemaCuentasPorCobrar.table(
  'regularizacion_ventas',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    regularizacionId: uuid().notNull(),
    ventaId: uuid().notNull(),
    cajaId: uuid().notNull(),
    monto: numeric({ precision: 14, scale: 2 }).notNull(),
    vigente: boolean().notNull().default(true),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    ...llavesDeVenta(t),
    unique('regularizacion_ventas_unica').on(t.regularizacionId, t.ventaId),
    uniqueIndex('regularizacion_ventas_venta_vigente_unica')
      .on(t.ventaId)
      .where(sql`${t.vigente}`),
    index('regularizacion_ventas_venta_idx').on(t.ventaId),
    check('regularizacion_ventas_monto_positivo', sql`${t.monto} > 0`),
    politicaPorEmpresa(),
    ...politicasDeSusVentas(),
  ],
);

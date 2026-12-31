import { sql } from 'drizzle-orm';
import {
  check,
  foreignKey,
  index,
  jsonb,
  numeric,
  text,
  uniqueIndex,
  uuid,
  type AnyPgColumn,
} from 'drizzle-orm/pg-core';
import { politicaPorAlcanceOSi } from '../../../core/base-datos/alcance.js';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { conceptosDeIngreso } from '../../../libro-de-ventas/infraestructura/persistencia/conceptos-de-ingreso.tablas.js';
import type { InteresDeLaNota } from '../../aplicacion/puertos/puertos-de-notas-de-venta.js';
import {
  CLASES_DE_NOTA_DE_VENTA,
  ESTADOS_DE_NOTA_DE_VENTA,
  type ClaseDeNotaDeVenta,
  type EstadoDeNotaDeVenta,
  type TipoDeNotaDeVenta,
} from '../../dominio/nota-de-venta.js';
import { ALCANCE_DE_CAJAS } from './alcance-de-cajas.js';
import { certificacionesFel } from './certificaciones-fel.tablas.js';
import { lista } from './compartido.js';
import { esquemaCuentasPorCobrar } from './esquema.tablas.js';
import { lineasDeVenta } from './lineas-de-venta.tablas.js';
import { ventas } from './ventas.tablas.js';

/** La caja directa no se asigna a nadie: sus notas las ve quien ve sus ventas. */
const LOS_DE_LA_DIRECTA = `caja_id in (select c.id from cuentas_por_cobrar.cajas c where c.clase = 'directa')`;

type ColumnasDeLaNota = Record<
  | 'ventaId'
  | 'empresaId'
  | 'conceptoDeIngresoId'
  | 'certificacionId'
  | 'clase'
  | 'estado'
  | 'tipoDte'
  | 'monto'
  | 'interes'
  | 'lineaId',
  AnyPgColumn
>;

const llaves = (t: ColumnasDeLaNota) => [
  foreignKey({
    name: 'notas_de_venta_venta_fk',
    columns: [t.ventaId, t.empresaId],
    foreignColumns: [ventas.id, ventas.empresaId],
  }),
  foreignKey({
    name: 'notas_de_venta_linea_fk',
    columns: [t.lineaId, t.ventaId, t.empresaId],
    foreignColumns: [lineasDeVenta.id, lineasDeVenta.ventaId, lineasDeVenta.empresaId],
  }),
  foreignKey({
    name: 'notas_de_venta_concepto_fk',
    columns: [t.conceptoDeIngresoId, t.empresaId],
    foreignColumns: [conceptosDeIngreso.id, conceptosDeIngreso.empresaId],
  }),
  foreignKey({
    name: 'notas_de_venta_certificacion_fk',
    columns: [t.certificacionId, t.empresaId],
    foreignColumns: [certificacionesFel.id, certificacionesFel.empresaId],
  }),
];

const reglas = (t: ColumnasDeLaNota) => [
  check('notas_de_venta_clase_valida', sql`${t.clase} in (${lista(CLASES_DE_NOTA_DE_VENTA)})`),
  check('notas_de_venta_estado_valido', sql`${t.estado} in (${lista(ESTADOS_DE_NOTA_DE_VENTA)})`),
  check('notas_de_venta_tipo_segun_clase', sql`(${t.clase} = 'debito') = (${t.tipoDte} = 'NDEB')`),
  check('notas_de_venta_tipo_valido', sql`${t.tipoDte} in ('NDEB', 'NCRE', 'NABN')`),
  check('notas_de_venta_monto_positivo', sql`${t.monto} > 0`),
  check('notas_de_venta_interes_solo_de_debito', sql`${t.interes} is null or ${t.clase} = 'debito'`),
];

/**
 * Las notas de débito y las rebajas que se le piden al certificador sobre una venta facturada (FEL-C12). La aplicación
 * solo cambia en qué van. Una en trámite por venta.
 */
export const notasDeVenta = esquemaCuentasPorCobrar.table(
  'notas_de_venta',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    ventaId: uuid().notNull(),
    cajaId: uuid().notNull(),
    claseDeCaja: text().notNull(),
    clase: text().$type<ClaseDeNotaDeVenta>().notNull(),
    tipoDte: text().$type<TipoDeNotaDeVenta>().notNull(),
    conceptoDeIngresoId: uuid().notNull(),
    monto: numeric({ precision: 14, scale: 2 }).notNull(),
    motivo: text().notNull(),
    /** Lo calculado al pedirla: es lo que se anota como cobrado al certificarse. */
    interes: jsonb().$type<InteresDeLaNota>(),
    solicitudId: uuid().notNull(),
    /** La línea de la factura que corrige, cuando hay más de un tratamiento del IVA. */
    lineaId: uuid(),
    claveDeIdempotencia: uuid(),
    hashDelContenido: text(),
    certificacionId: uuid(),
    /** El cargo (débito) o el abono (rebaja) que dejó en la cartera. */
    documentoId: uuid(),
    /** En una rebaja, lo que dejó a favor de una venta pagada con saldo de una devolución fuera de plazo. */
    saldoHeredado: numeric({ precision: 14, scale: 2 }).notNull().default('0'),
    estado: text().$type<EstadoDeNotaDeVenta>().notNull().default('en_tramite'),
    rechazo: text(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    ...llaves(t),
    ...reglas(t),
    uniqueIndex('notas_de_venta_una_en_tramite')
      .on(t.ventaId)
      .where(sql`estado = 'en_tramite'`),
    uniqueIndex('notas_de_venta_clave_unica').on(t.empresaId, t.claveDeIdempotencia),
    index('notas_de_venta_venta_idx').on(t.ventaId, t.creadoEn),
    politicaPorEmpresa(),
    politicaPorAlcanceOSi(ALCANCE_DE_CAJAS, 'caja_id', LOS_DE_LA_DIRECTA),
  ],
);

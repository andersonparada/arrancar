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
  uuid,
  type AnyPgColumn,
  type ForeignKeyBuilder,
} from 'drizzle-orm/pg-core';
import { politicaPorAlcanceOSi } from '../../../core/base-datos/alcance.js';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { documentos as documentosDeInventario } from '../../../inventarios/infraestructura/persistencia/documentos.tablas.js';
import type { DestinoDeLoHecho } from '../../dominio/insumos-de-devolucion.js';
import { ALCANCE_DE_CAJAS } from './alcance-de-cajas.js';
import type { ClaseDeCaja } from './cajas.tablas.js';
import { columnasDeAnulacion } from './compartido.js';
import {
  indicesDeDevolucionDeVenta,
  llavesDeDevolucionDeVenta,
  restriccionesDeDevolucionDeVenta,
} from './devoluciones-de-venta.restricciones.js';
import { esquemaCuentasPorCobrar } from './esquema.tablas.js';
import { lineasDeVenta } from './lineas-de-venta.tablas.js';

/** La de la caja directa la ve quien ve su venta, como sus pagos (§24.8-M). */
const siSeVeSuVenta = (tabla: 'devoluciones_de_venta' | 'lineas_de_devolucion') =>
  `clase_de_caja = 'directa' and exists (select 1 from cuentas_por_cobrar.ventas v where v.id = ${tabla}.venta_id)`;

/**
 * La devolución de parte (o todo) de una venta (VCJ-14). La venta no se edita: queda con sus devoluciones. El total se
 * reparte en lo que bajó la deuda, lo entregado y lo que quedó a favor. Con factura lleva la certificación de su nota.
 * Nunca se borra: se anula con motivo.
 */
export const devolucionesDeVenta = esquemaCuentasPorCobrar.table(
  'devoluciones_de_venta',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    ventaId: uuid().notNull(),
    cajaId: uuid().notNull(),
    claseDeCaja: text().$type<ClaseDeCaja>().notNull(),
    turnoId: uuid(),
    numero: integer().notNull(),
    anioDeNumero: integer().notNull(),
    fecha: date().notNull(),
    clase: text().$type<'formal' | 'control'>().notNull(),
    claveDeIdempotencia: uuid().notNull(),
    hashDelContenido: text().notNull(),
    total: numeric({ precision: 14, scale: 2 }).notNull(),
    aLaDeuda: numeric({ precision: 14, scale: 2 }).notNull(),
    entregado: numeric({ precision: 14, scale: 2 }).notNull(),
    aFavor: numeric({ precision: 14, scale: 2 }).notNull(),
    medioId: uuid(),
    /** Si salió por Bancos, cómo. */
    devueltoCon: text().$type<'cheque' | 'nota_de_debito'>(),
    referencia: text(),
    recibidoPor: text(),
    motivo: text().notNull(),
    certificacionId: uuid(),
    /** De una factura que no se pudo anular ni rebajar: el libro y el IVA no bajaron (§8.5). */
    porRegularizar: boolean().notNull().default(false),
    /** Parte de `aFavor` pagada con saldo de una devolución fuera de plazo: conserva la marca. */
    saldoHeredado: numeric({ precision: 14, scale: 2 }).notNull().default('0'),
    origenDeCertificacion: text().generatedAlwaysAs(sql`'devolucion'`),
    autorizacionId: uuid(),
    autorizacionDeAnulacionId: uuid(),
    estado: text().$type<'vigente' | 'anulada'>().notNull().default('vigente'),
    fechaDeAnulacion: date(),
    ...columnasDeAnulacion(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    ...llavesDeDevolucionDeVenta(t),
    ...indicesDeDevolucionDeVenta(t),
    ...restriccionesDeDevolucionDeVenta(t),
    politicaPorEmpresa(),
    politicaPorAlcanceOSi(ALCANCE_DE_CAJAS, 'caja_id', siSeVeSuVenta('devoluciones_de_venta')),
  ],
);

const columnasDeLineas = {
  id: idPrimario(),
  empresaId: uuid()
    .notNull()
    .references(() => empresas.id, { onDelete: 'cascade' }),
  devolucionId: uuid().notNull(),
  ventaId: uuid().notNull(),
  cajaId: uuid().notNull(),
  claseDeCaja: text().$type<ClaseDeCaja>().notNull(),
  lineaDeVentaId: uuid().notNull(),
  cantidad: numeric({ precision: 14, scale: 4 }).notNull(),
  monto: numeric({ precision: 14, scale: 2 }).notNull(),
  /** El IVA que rebaja en una venta sin factura del régimen general (D6); nulo si no lleva o es de antes. */
  ivaRebajado: numeric({ precision: 14, scale: 2 }),
  movimientoDeSalidaId: uuid(),
  documentoDeInventarioId: uuid(),
  costoAlRegistrar: numeric({ precision: 14, scale: 2 }),
  /** Solo en lo hecho al momento de venderlo (PRO-4b); sus insumos van en `insumos_devueltos`. */
  destinoDeReceta: text().$type<DestinoDeLoHecho>(),
  ...marcasDeTiempo,
  ...autoria,
};

type TLinea = Record<keyof typeof columnasDeLineas, AnyPgColumn>;

const llavesDeLinea = (t: TLinea): ForeignKeyBuilder[] => [
  foreignKey({
    name: 'lineas_de_devolucion_devolucion_fk',
    columns: [t.devolucionId, t.ventaId, t.cajaId, t.empresaId],
    foreignColumns: [
      devolucionesDeVenta.id,
      devolucionesDeVenta.ventaId,
      devolucionesDeVenta.cajaId,
      devolucionesDeVenta.empresaId,
    ],
  }),
  foreignKey({
    name: 'lineas_de_devolucion_linea_fk',
    columns: [t.lineaDeVentaId, t.ventaId, t.empresaId],
    foreignColumns: [lineasDeVenta.id, lineasDeVenta.ventaId, lineasDeVenta.empresaId],
  }),
  foreignKey({
    name: 'lineas_de_devolucion_documento_de_inventario_fk',
    columns: [t.documentoDeInventarioId, t.empresaId],
    foreignColumns: [documentosDeInventario.id, documentosDeInventario.empresaId],
  }),
];

const indicesDeLinea = (t: TLinea) => [
  unique('lineas_de_devolucion_fila_unica')
    .on(t.devolucionId, t.lineaDeVentaId, t.movimientoDeSalidaId)
    .nullsNotDistinct(),
  unique('lineas_de_devolucion_id_empresa_unico').on(t.id, t.empresaId),
  index('lineas_de_devolucion_linea_idx').on(t.lineaDeVentaId),
  index('lineas_de_devolucion_venta_idx').on(t.ventaId),
  index('lineas_de_devolucion_movimiento_idx')
    .on(t.movimientoDeSalidaId)
    .where(sql`${t.movimientoDeSalidaId} is not null`),
  index('lineas_de_devolucion_documento_idx')
    .on(t.documentoDeInventarioId)
    .where(sql`${t.documentoDeInventarioId} is not null`),
];

const checksDeLinea = (t: TLinea) => [
  check(
    'lineas_de_devolucion_destino_de_receta',
    sql`${t.destinoDeReceta} in ('no_preparado', 'perdido', 'consumido')`,
  ),
  check('lineas_de_devolucion_cantidad_positiva', sql`${t.cantidad} > 0`),
  check('lineas_de_devolucion_monto_no_negativo', sql`${t.monto} >= 0`),
  check('lineas_de_devolucion_iva_dentro_del_monto', sql`${t.ivaRebajado} between 0 and ${t.monto}`),
  check(
    'lineas_de_devolucion_kardex_completo',
    sql`num_nonnulls(${t.movimientoDeSalidaId}, ${t.documentoDeInventarioId}, ${t.costoAlRegistrar}) in (0, 3)`,
  ),
];

/** Una fila por línea vendida y por salida del kardex (lote). Solo se agregan: ni se cambian ni se borran. */
export const lineasDeDevolucion = esquemaCuentasPorCobrar.table('lineas_de_devolucion', columnasDeLineas, (t) => [
  ...llavesDeLinea(t),
  ...indicesDeLinea(t),
  ...checksDeLinea(t),
  politicaPorEmpresa(),
  politicaPorAlcanceOSi(ALCANCE_DE_CAJAS, 'caja_id', siSeVeSuVenta('lineas_de_devolucion')),
]);

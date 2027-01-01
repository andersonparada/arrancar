import { sql } from 'drizzle-orm';
import { boolean, check, index, numeric, smallint, text, unique, uuid } from 'drizzle-orm/pg-core';
import { politicaPorAlcanceOSi } from '../../../core/base-datos/alcance.js';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { usuarios } from '../../../core/identidad/infraestructura/persistencia/usuarios.tablas.js';
import { ALCANCE_DE_CAJAS } from './alcance-de-cajas.js';
import { largo, lista, type Cols } from './compartido.js';
import { esquemaCuentasPorCobrar } from './esquema.tablas.js';
import {
  CLASES_FISCALES,
  DESCARGAS_DE_PRODUCTO,
  TIPOS_DE_PRODUCTO,
  type ClaseFiscal,
  type DescargaDeProducto,
  type TipoDeProducto,
} from './productos.tablas.js';
import { llavesDeCatalogo, llavesDeVenta } from './lineas-de-venta.llaves.js';

export const ESTADOS_DE_DESCARGA = ['no_aplica', 'pendiente', 'hecha', 'revertida'] as const;
export type EstadoDeDescarga = (typeof ESTADOS_DE_DESCARGA)[number];

export type ColumnasDeLinea = Cols<
  | 'id'
  | 'empresaId'
  | 'ventaId'
  | 'cajaId'
  | 'orden'
  | 'productoId'
  | 'lineaDeComboId'
  | 'descripcion'
  | 'tipo'
  | 'descarga'
  | 'articuloId'
  | 'cantidad'
  | 'precioUnitario'
  | 'importePorMonto'
  | 'descuento'
  | 'total'
  | 'descuentoDadoPor'
  | 'precioDeReferencia'
  | 'precioPactado'
  | 'rebajaAutorizadaPor'
  | 'claseFiscal'
  | 'conceptoDeIngresoId'
  | 'estadoDeDescarga'
  | 'menuId'
  | 'documentoDeInventarioId'
>;
type T = ColumnasDeLinea;

const unicosEIndices = (t: T) => [
  unique('lineas_de_venta_id_empresa_unico').on(t.id, t.empresaId),
  unique('lineas_de_venta_id_venta_unico').on(t.id, t.ventaId, t.empresaId),
  unique('lineas_de_venta_orden_unico').on(t.ventaId, t.orden),
  index('lineas_de_venta_producto_idx').on(t.productoId),
  index('lineas_de_venta_pendientes_idx')
    .on(t.empresaId, t.estadoDeDescarga)
    .where(sql`${t.estadoDeDescarga} = 'pendiente'`),
  index('lineas_de_venta_articulo_idx')
    .on(t.articuloId)
    .where(sql`${t.articuloId} is not null`),
  index('lineas_de_venta_concepto_de_ingreso_idx')
    .on(t.conceptoDeIngresoId)
    .where(sql`${t.conceptoDeIngresoId} is not null`),
  index('lineas_de_venta_menu_idx')
    .on(t.menuId)
    .where(sql`${t.menuId} is not null`),
  index('lineas_de_venta_documento_de_inventario_idx')
    .on(t.documentoDeInventarioId)
    .where(sql`${t.documentoDeInventarioId} is not null`),
  index('lineas_de_venta_combo_idx')
    .on(t.lineaDeComboId)
    .where(sql`${t.lineaDeComboId} is not null`),
];

const checksDeCopias = (t: T) => [
  check(
    'lineas_de_venta_salida_con_documento',
    sql`${t.estadoDeDescarga} not in ('hecha', 'revertida') or ${t.documentoDeInventarioId} is not null`,
  ),
  largo('lineas_de_venta_descripcion_larga', t.descripcion, 200),
  check('lineas_de_venta_tipo_valido', sql`${t.tipo} in (${lista(TIPOS_DE_PRODUCTO)})`),
  check('lineas_de_venta_descarga_valida', sql`${t.descarga} in (${lista(DESCARGAS_DE_PRODUCTO)})`),
  check('lineas_de_venta_clase_fiscal_valida', sql`${t.claseFiscal} in (${lista(CLASES_FISCALES)})`),
  check('lineas_de_venta_estado_de_descarga_valido', sql`${t.estadoDeDescarga} in (${lista(ESTADOS_DE_DESCARGA)})`),
];

/** El importe antes del descuento: cantidad por precio, salvo el que fijó una venta por monto. */
const brutoDeLaLinea = (t: T) => sql`coalesce(${t.importePorMonto}, round(${t.cantidad} * ${t.precioUnitario}, 2))`;

/**
 * El importe por monto solo se aparta del de cantidad por precio en lo que vale media diezmilésima de la unidad: la
 * cantidad es la más cercana a ese importe.
 */
const checkDelImportePorMonto = (t: T) =>
  check(
    'lineas_de_venta_importe_por_monto_valido',
    sql`${t.importePorMonto} is null or (${t.lineaDeComboId} is null
      and abs(${t.cantidad} * ${t.precioUnitario} - ${t.importePorMonto}) <= ${t.precioUnitario} * 0.00005)`,
  );

/** El importe de la línea; en un componente de combo, `total` es su parte del combo y el precio es informativo (§4.3). */
const checksDeImportes = (t: T) => [
  check('lineas_de_venta_cantidad_positiva', sql`${t.cantidad} > 0`),
  check('lineas_de_venta_precio_no_negativo', sql`${t.precioUnitario} >= 0`),
  check('lineas_de_venta_total_positivo', sql`${t.total} > 0`),
  check('lineas_de_venta_descuento_acotado', sql`${t.descuento} >= 0 and ${t.descuento} <= ${brutoDeLaLinea(t)}`),
  check(
    'lineas_de_venta_total_cuadra',
    sql`${t.lineaDeComboId} is not null or ${t.total} = ${brutoDeLaLinea(t)} - ${t.descuento}`,
  ),
  check('lineas_de_venta_descuento_con_autor', sql`${t.descuento} = 0 or ${t.descuentoDadoPor} is not null`),
];

/** El precio escrito al vender (PRECIO-VENTA): sin descuento, ni combo ni menú, y con autor si bajó. */
const checksDePrecioEscrito = (t: T) => [
  check(
    'lineas_de_venta_precio_de_referencia_valido',
    sql`${t.precioDeReferencia} is null or (${t.precioDeReferencia} >= 0
      and (${t.precioDeReferencia} <> ${t.precioUnitario} or ${t.precioPactado}) and ${t.descuento} = 0 and ${t.lineaDeComboId} is null and ${t.menuId} is null and ${t.tipo} <> 'combo')`,
  ),
  check('lineas_de_venta_pactado_con_referencia', sql`not ${t.precioPactado} or ${t.precioDeReferencia} is not null`),
  check(
    'lineas_de_venta_rebaja_con_autor',
    sql`(${t.rebajaAutorizadaPor} is not null) = coalesce(${t.precioDeReferencia} = 0
      or ${t.precioUnitario} < ${t.precioDeReferencia}, false)`,
  ),
];

/** La línea de una venta directa sigue a su venta: se ve y se escribe si se ve la venta (§24.8-M). */
const SI_SE_VE_SU_VENTA = `exists (select 1 from cuentas_por_cobrar.ventas v where v.id = lineas_de_venta.venta_id and v.clase_de_caja = 'directa')`;

/**
 * Las líneas de una venta (§9.9): lo que se vendió, con la descripción, el tipo, la descarga y la clase fiscal
 * copiados del producto, para que el pasado no cambie. Nunca se borran (`no action` hacia la venta). Solo se actualizan
 * el estado de la descarga, el costo y la salida de la descarga posterior, que Inventarios responde después.
 */
export const lineasDeVenta = esquemaCuentasPorCobrar.table(
  'lineas_de_venta',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    ventaId: uuid().notNull(),
    cajaId: uuid().notNull(),
    orden: smallint().notNull(),
    productoId: uuid().notNull(),
    lineaDeComboId: uuid(),
    /** El menú del día del que salió el precio; nulo si se vendió fuera de un menú. */
    menuId: uuid(),
    /** El documento de Inventarios con el que salió esta línea: al vender, al entregar o desde la bandeja. */
    documentoDeInventarioId: uuid(),
    descripcion: text().notNull(),
    tipo: text().$type<TipoDeProducto>().notNull(),
    descarga: text().$type<DescargaDeProducto>().notNull(),
    articuloId: uuid(),
    cantidad: numeric({ precision: 14, scale: 4 }).notNull(),
    precioUnitario: numeric({ precision: 14, scale: 2 }).notNull(),
    /** Venta por monto: el importe pedido cuando cantidad por precio no lo da al centavo. */
    importePorMonto: numeric({ precision: 14, scale: 2 }),
    descuento: numeric({ precision: 14, scale: 2 }).notNull().default('0'),
    total: numeric({ precision: 14, scale: 2 }).notNull(),
    descuentoDadoPor: uuid().references(() => usuarios.id),
    precioDeReferencia: numeric({ precision: 14, scale: 2 }),
    /** El precio se pactó en la venta: la referencia es el menor que se aceptaba sin autorización ese día. */
    precioPactado: boolean().notNull().default(false),
    rebajaAutorizadaPor: uuid().references(() => usuarios.id),
    claseFiscal: text().$type<ClaseFiscal>().notNull(),
    escenarioDeExencion: smallint(),
    conceptoDeIngresoId: uuid(),
    costoAlRegistrar: numeric({ precision: 14, scale: 2 }),
    estadoDeDescarga: text().$type<EstadoDeDescarga>().notNull(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    ...llavesDeVenta(t),
    ...llavesDeCatalogo(t),
    ...unicosEIndices(t),
    ...checksDeCopias(t),
    ...checksDeImportes(t),
    checkDelImportePorMonto(t),
    ...checksDePrecioEscrito(t),
    politicaPorEmpresa(),
    politicaPorAlcanceOSi(ALCANCE_DE_CAJAS, 'caja_id', SI_SE_VE_SU_VENTA),
  ],
);

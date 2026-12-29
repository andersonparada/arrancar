import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  foreignKey,
  index,
  numeric,
  smallint,
  text,
  unique,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { nombreNormalizado } from '../../../core/base-datos/nombre-normalizado.js';
import { archivos } from '../../../core/archivos/infraestructura/persistencia/archivos.tablas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { articulos } from '../../../inventarios/infraestructura/persistencia/articulos.tablas.js';
import { conceptosDeIngreso } from '../../../libro-de-ventas/infraestructura/persistencia/conceptos-de-ingreso.tablas.js';
import { largo, largoOpcional, lista, type Cols } from './compartido.js';
import { esquemaCuentasPorCobrar } from './esquema.tablas.js';

export const TIPOS_DE_PRODUCTO = ['articulo', 'platillo', 'servicio', 'bien_sin_existencia', 'combo'] as const;
export const DESCARGAS_DE_PRODUCTO = ['existencia', 'receta', 'ninguna'] as const;
export const CLASES_FISCALES = ['gravada', 'exenta'] as const;
export type TipoDeProducto = (typeof TIPOS_DE_PRODUCTO)[number];
export type DescargaDeProducto = (typeof DESCARGAS_DE_PRODUCTO)[number];
export type ClaseFiscal = (typeof CLASES_FISCALES)[number];

type T = Cols<
  | 'id'
  | 'empresaId'
  | 'nombre'
  | 'codigo'
  | 'tipo'
  | 'articuloId'
  | 'descarga'
  | 'precio'
  | 'categoriaDeVenta'
  | 'conceptoDeIngresoId'
  | 'claseFiscal'
  | 'escenarioDeExencion'
  | 'fotoArchivoId'
  | 'precioAlVender'
  | 'fueraDeBodega'
>;

const llaves = (t: T) => [
  foreignKey({
    name: 'productos_articulo_fk',
    columns: [t.articuloId, t.empresaId],
    foreignColumns: [articulos.id, articulos.empresaId],
  }),
  foreignKey({
    name: 'productos_concepto_de_ingreso_fk',
    columns: [t.conceptoDeIngresoId, t.empresaId],
    foreignColumns: [conceptosDeIngreso.id, conceptosDeIngreso.empresaId],
  }),
  foreignKey({
    name: 'productos_foto_fk',
    columns: [t.fotoArchivoId, t.empresaId],
    foreignColumns: [archivos.id, archivos.empresaId],
  }),
];

const unicosEIndices = (t: T) => [
  unique('productos_id_empresa_unico').on(t.id, t.empresaId),
  uniqueIndex('productos_nombre_unico').on(t.empresaId, nombreNormalizado(t.nombre)),
  uniqueIndex('productos_codigo_unico')
    .on(t.empresaId, t.codigo)
    .where(sql`${t.codigo} is not null`),
  index('productos_nombre_trgm_idx').using('gin', sql`${t.nombre} gin_trgm_ops`),
  index('productos_articulo_idx')
    .on(t.articuloId)
    .where(sql`${t.articuloId} is not null`),
  index('productos_concepto_de_ingreso_idx')
    .on(t.conceptoDeIngresoId)
    .where(sql`${t.conceptoDeIngresoId} is not null`),
  index('productos_foto_idx')
    .on(t.fotoArchivoId)
    .where(sql`${t.fotoArchivoId} is not null`),
];

/** Artículo y platillo apuntan a Inventarios; servicio, bien sin existencia y combo no (§24.2). */
const checksDeTipo = (t: T) => [
  check('productos_tipo_valido', sql`${t.tipo} in (${lista(TIPOS_DE_PRODUCTO)})`),
  check('productos_descarga_valida', sql`${t.descarga} in (${lista(DESCARGAS_DE_PRODUCTO)})`),
  check('productos_articulo_segun_tipo', sql`(${t.articuloId} is not null) = (${t.tipo} in ('articulo', 'platillo'))`),
  check(
    'productos_descarga_segun_tipo',
    sql`case ${t.tipo}
      when 'articulo' then ${t.descarga} = 'existencia'
      when 'platillo' then ${t.descarga} in ('existencia', 'receta')
      else ${t.descarga} = 'ninguna' end`,
  ),
];

const checksDeDatos = (t: T) => [
  largo('productos_nombre_largo', t.nombre, 120),
  largoOpcional('productos_codigo_largo', t.codigo, 40),
  largoOpcional('productos_categoria_de_venta_largo', t.categoriaDeVenta, 40),
  // Con «el precio se pacta en cada venta» el precio es el menor sin autorización, y puede no haberlo (0).
  check('productos_precio_positivo', sql`${t.precio} > 0 or (${t.precioAlVender} and ${t.precio} = 0)`),
  check('productos_precio_al_vender_sin_combo', sql`not ${t.precioAlVender} or ${t.tipo} <> 'combo'`),
  check('productos_fuera_de_bodega_sin_existencia', sql`not ${t.fueraDeBodega} or ${t.tipo} = 'bien_sin_existencia'`),
  check('productos_clase_fiscal_valida', sql`${t.claseFiscal} in (${lista(CLASES_FISCALES)})`),
  check(
    'productos_escenario_de_exencion_valido',
    sql`${t.escenarioDeExencion} is null or (${t.claseFiscal} <> 'gravada' and ${t.escenarioDeExencion} between 1 and 99)`,
  ),
];

/**
 * Lo que se vende (§9.4, §24.2): artículo y platillo de Inventarios, servicio, bien sin existencia (inventario
 * periódico) y combo. El precio lleva el IVA incluido si aplica. El concepto de ingreso es obligatorio solo al vender
 * con una forma formal (lo exige el dominio). Es de la empresa, sin alcance por caja.
 */
export const productos = esquemaCuentasPorCobrar.table(
  'productos',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    nombre: text().notNull(),
    codigo: text(),
    tipo: text().$type<TipoDeProducto>().notNull(),
    articuloId: uuid(),
    descarga: text().$type<DescargaDeProducto>().notNull(),
    precio: numeric({ precision: 14, scale: 2 }).notNull(),
    categoriaDeVenta: text(),
    conceptoDeIngresoId: uuid(),
    claseFiscal: text().$type<ClaseFiscal>().notNull().default('gravada'),
    /** La base legal que se imprime al facturar lo exento (frase tipo 4 de la SAT). */
    escenarioDeExencion: smallint(),
    fotoArchivoId: uuid(),
    precioAlVender: boolean().notNull().default(false),
    fueraDeBodega: boolean().notNull().default(false),
    activo: boolean().notNull().default(true),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [...llaves(t), ...unicosEIndices(t), ...checksDeTipo(t), ...checksDeDatos(t), politicaPorEmpresa()],
);

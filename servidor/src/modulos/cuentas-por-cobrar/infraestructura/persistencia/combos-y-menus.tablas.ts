import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  date,
  foreignKey,
  index,
  integer,
  numeric,
  primaryKey,
  text,
  unique,
  uuid,
} from 'drizzle-orm/pg-core';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { largo } from './compartido.js';
import { esquemaCuentasPorCobrar } from './esquema.tablas.js';
import { productos } from './productos.tablas.js';

/** De qué se compone un combo, con la cantidad de cada componente. Un componente no puede ser otro combo (dominio). */
export const componentesDeCombo = esquemaCuentasPorCobrar.table(
  'componentes_de_combo',
  {
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    comboId: uuid().notNull(),
    productoId: uuid().notNull(),
    cantidad: numeric({ precision: 14, scale: 4 }).notNull(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    primaryKey({ columns: [t.comboId, t.productoId] }),
    foreignKey({
      name: 'componentes_de_combo_combo_fk',
      columns: [t.comboId, t.empresaId],
      foreignColumns: [productos.id, productos.empresaId],
    }),
    foreignKey({
      name: 'componentes_de_combo_producto_fk',
      columns: [t.productoId, t.empresaId],
      foreignColumns: [productos.id, productos.empresaId],
    }),
    index('componentes_de_combo_producto_idx').on(t.productoId),
    check('componentes_de_combo_distintos', sql`${t.comboId} <> ${t.productoId}`),
    check('componentes_de_combo_cantidad_positiva', sql`${t.cantidad} > 0`),
    politicaPorEmpresa(),
  ],
);

/** El menú de un día (restaurantes y comedores): qué se ofrece y a qué precio ese día. */
export const menusDelDia = esquemaCuentasPorCobrar.table(
  'menus_del_dia',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    fecha: date().notNull(),
    nombre: text().notNull(),
    activo: boolean().notNull().default(true),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    unique('menus_del_dia_id_empresa_unico').on(t.id, t.empresaId),
    unique('menus_del_dia_fecha_nombre_unico').on(t.empresaId, t.fecha, t.nombre),
    largo('menus_del_dia_nombre_largo', t.nombre, 80),
    politicaPorEmpresa(),
  ],
);

/** Un producto dentro de un menú: precio del día (nulo = el del producto) y cupo (nulo = sin límite). */
export const renglonesDeMenu = esquemaCuentasPorCobrar.table(
  'renglones_de_menu',
  {
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    menuId: uuid().notNull(),
    productoId: uuid().notNull(),
    precioDelDia: numeric({ precision: 14, scale: 2 }),
    cupo: integer(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    primaryKey({ columns: [t.menuId, t.productoId] }),
    foreignKey({
      name: 'renglones_de_menu_menu_fk',
      columns: [t.menuId, t.empresaId],
      foreignColumns: [menusDelDia.id, menusDelDia.empresaId],
    }).onDelete('cascade'),
    foreignKey({
      name: 'renglones_de_menu_producto_fk',
      columns: [t.productoId, t.empresaId],
      foreignColumns: [productos.id, productos.empresaId],
    }),
    index('renglones_de_menu_producto_idx').on(t.productoId),
    check('renglones_de_menu_precio_positivo', sql`${t.precioDelDia} is null or ${t.precioDelDia} > 0`),
    check('renglones_de_menu_cupo_no_negativo', sql`${t.cupo} is null or ${t.cupo} >= 0`),
    politicaPorEmpresa(),
  ],
);

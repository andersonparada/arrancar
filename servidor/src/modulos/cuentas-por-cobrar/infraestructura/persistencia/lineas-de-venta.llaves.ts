import { foreignKey } from 'drizzle-orm/pg-core';
import { articulos } from '../../../inventarios/infraestructura/persistencia/articulos.tablas.js';
import { documentos as documentosDeInventario } from '../../../inventarios/infraestructura/persistencia/documentos.tablas.js';
import { conceptosDeIngreso } from '../../../libro-de-ventas/infraestructura/persistencia/conceptos-de-ingreso.tablas.js';
import { menusDelDia } from './combos-y-menus.tablas.js';
import type { ColumnasDeLinea } from './lineas-de-venta.tablas.js';
import { productos } from './productos.tablas.js';
import { ventas } from './ventas.tablas.js';

type T = ColumnasDeLinea;

export const llavesDeVenta = (t: T) => [
  foreignKey({
    name: 'lineas_de_venta_venta_fk',
    columns: [t.ventaId, t.cajaId, t.empresaId],
    foreignColumns: [ventas.id, ventas.cajaId, ventas.empresaId],
  }),
  foreignKey({
    name: 'lineas_de_venta_producto_fk',
    columns: [t.productoId, t.empresaId],
    foreignColumns: [productos.id, productos.empresaId],
  }),
  foreignKey({
    name: 'lineas_de_venta_menu_fk',
    columns: [t.menuId, t.empresaId],
    foreignColumns: [menusDelDia.id, menusDelDia.empresaId],
  }),
  foreignKey({
    name: 'lineas_de_venta_documento_de_inventario_fk',
    columns: [t.documentoDeInventarioId, t.empresaId],
    foreignColumns: [documentosDeInventario.id, documentosDeInventario.empresaId],
  }),
];

export const llavesDeCatalogo = (t: T) => [
  foreignKey({
    name: 'lineas_de_venta_articulo_fk',
    columns: [t.articuloId, t.empresaId],
    foreignColumns: [articulos.id, articulos.empresaId],
  }),
  foreignKey({
    name: 'lineas_de_venta_concepto_de_ingreso_fk',
    columns: [t.conceptoDeIngresoId, t.empresaId],
    foreignColumns: [conceptosDeIngreso.id, conceptosDeIngreso.empresaId],
  }),
  foreignKey({
    name: 'lineas_de_venta_combo_fk',
    columns: [t.lineaDeComboId, t.empresaId],
    foreignColumns: [t.id, t.empresaId],
  }),
];

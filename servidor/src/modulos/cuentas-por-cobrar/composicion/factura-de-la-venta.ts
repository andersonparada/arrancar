import { ObtenerTiposDeFacturaDeLaVenta } from '../aplicacion/casos-uso/ventas/obtener-tipos-de-factura-de-la-venta.js';
import { RegistrarFacturaDeLaVenta } from '../aplicacion/casos-uso/ventas/registrar-factura-de-la-venta.js';
import type { DependenciasDeVentasConFactura } from '../aplicacion/apoyo/ventas/con-factura/dependencias-de-ventas-con-factura.js';
import { LigaDesdeLaVenta } from '../aplicacion/apoyo/ventas/con-factura/liga-desde-la-venta.js';
import { rutasDeSuFactura } from '../http/factura-de-la-venta.rutas.js';

/** «Registrar su factura» en la ficha de la venta (D1-i). */
export const rutasDeFacturaDeLaVenta = (dependencias: DependenciasDeVentasConFactura) =>
  rutasDeSuFactura({
    registrar: new RegistrarFacturaDeLaVenta({ ...dependencias, liga: new LigaDesdeLaVenta(dependencias) }),
    tipos: new ObtenerTiposDeFacturaDeLaVenta(dependencias),
  });

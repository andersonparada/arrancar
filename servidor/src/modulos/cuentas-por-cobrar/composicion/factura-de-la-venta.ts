import { ObtenerTiposDeFacturaDeLaVenta } from '../aplicacion/casos-uso/ventas/obtener-tipos-de-factura-de-la-venta.js';
import { ConsultarConceptosDeSuFactura } from '../aplicacion/casos-uso/ventas/consultar-conceptos-de-su-factura.js';
import { RegistrarFacturaDeLaVenta } from '../aplicacion/casos-uso/ventas/registrar-factura-de-la-venta.js';
import { ConceptosDeSuFactura } from '../aplicacion/apoyo/ventas/con-factura/conceptos-de-su-factura.js';
import type { DependenciasDeVentasConFactura } from '../aplicacion/apoyo/ventas/con-factura/dependencias-de-ventas-con-factura.js';
import { LigaDesdeLaVenta } from '../aplicacion/apoyo/ventas/con-factura/liga-desde-la-venta.js';
import { rutasDeSuFactura } from '../http/factura-de-la-venta.rutas.js';
import { CuentasDeIngresoEnMediador } from '../infraestructura/cuentas-de-ingreso-en-mediador.js';
import { ConceptosDeLaFacturaDrizzle } from '../infraestructura/persistencia/conceptos-de-la-factura.drizzle.js';

/** «Registrar su factura» en la ficha de la venta (D1-i). */
export const rutasDeFacturaDeLaVenta = (dependencias: DependenciasDeVentasConFactura) => {
  const conceptos = new ConceptosDeSuFactura({
    lecturas: new ConceptosDeLaFacturaDrizzle(),
    cuentas: new CuentasDeIngresoEnMediador(),
    auditoria: dependencias.auditoria,
  });
  const liga = new LigaDesdeLaVenta(dependencias);
  return rutasDeSuFactura({
    registrar: new RegistrarFacturaDeLaVenta({ ...dependencias, liga, conceptos }),
    tipos: new ObtenerTiposDeFacturaDeLaVenta(dependencias),
    conceptos: new ConsultarConceptosDeSuFactura({ ...dependencias, conceptos }),
  });
};

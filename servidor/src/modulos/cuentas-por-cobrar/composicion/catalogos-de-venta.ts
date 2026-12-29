import type { FastifyPluginAsync } from 'fastify';
import { rutasDeConceptosDeCaja } from './conceptos-de-caja.js';
import { rutasDeLosControles } from './controles.js';
import { rutasDeFormas } from './formas.js';
import { rutasDeFormasConCertificador } from './formas-con-certificador.js';
import { rutasDeVentasSinFactura } from './ventas-sin-factura.js';
import { rutasDeMediosDePago } from './medios-de-pago.js';
import { rutasDeMenus } from './menus.js';
import { rutasDeNumeraciones } from './numeraciones.js';
import { rutasDeProductos } from './productos.js';

/**
 * Las rutas de lo que se configura antes de vender (VCJ-1): medios de pago, conceptos de caja, productos con sus combos y los
 * menús del día, formas de control, sus numeraciones y los controles de la empresa.
 */
export const rutasDeCatalogosDeVenta = (): FastifyPluginAsync[] => [
  rutasDeMediosDePago(),
  rutasDeConceptosDeCaja(),
  rutasDeProductos(),
  rutasDeMenus(),
  rutasDeFormas(),
  rutasDeFormasConCertificador(),
  rutasDeVentasSinFactura(),
  rutasDeNumeraciones(),
  rutasDeLosControles(),
];

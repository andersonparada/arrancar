import type { FastifyPluginAsync } from 'fastify';
import { rutasDeConceptosDeCaja } from './conceptos-de-caja.js';
import { rutasDeLosControles } from './controles.js';
import { rutasDeFormas } from './formas.js';
import { rutasDeMediosDePago } from './medios-de-pago.js';
import { rutasDeNumeraciones } from './numeraciones.js';
import { rutasDeProductos } from './productos.js';

/**
 * Las rutas de lo que se configura antes de vender (VCJ-1): medios de pago, conceptos de caja, productos con sus combos,
 * formas de control, sus numeraciones y los controles de la empresa.
 */
export const rutasDeCatalogosDeVenta = (): FastifyPluginAsync[] => [
  rutasDeMediosDePago(),
  rutasDeConceptosDeCaja(),
  rutasDeProductos(),
  rutasDeFormas(),
  rutasDeNumeraciones(),
  rutasDeLosControles(),
];

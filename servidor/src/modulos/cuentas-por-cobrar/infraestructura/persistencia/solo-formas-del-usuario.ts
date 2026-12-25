import { isNull } from 'drizzle-orm';
import { formasDeVenta } from './formas-de-venta.tablas.js';

/**
 * Las formas que el usuario crea, ve y usa: las de control. Las formales son internas (una por tipo de factura y
 * localidad, VCJ-9): no se ofrecen en Formas ni en el mostrador ni cambian la clase de recibo que se sugiere.
 */
export const SOLO_FORMAS_DEL_USUARIO = isNull(formasDeVenta.modoFel);

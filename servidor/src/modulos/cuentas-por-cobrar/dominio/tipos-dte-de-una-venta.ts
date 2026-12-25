import type { TipoDteDeUnaVenta } from '../../core/contratos/libro-de-ventas-facturas-de-venta.contratos.js';

/** Las facturas que se pueden registrar desde una venta; el Libro de ventas vuelve a revisarlo. */
export const TIPOS_DTE_DE_UNA_VENTA = [
  'FACT',
  'FCAM',
  'FPEQ',
  'FCAP',
  'FARP',
  'FCRP',
  'FPEC',
  'FCPC',
] as const satisfies readonly TipoDteDeUnaVenta[];

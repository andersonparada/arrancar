import type { TipoDteDeUnaVenta } from '../../core/contratos/libro-de-ventas-facturas-de-venta.contratos.js';
import {
  FacturaDeUnaVenta,
  FacturaQueNoEsDeUnaVenta,
  FechaDeFacturaFutura,
  TipoDeFacturaNoAdmitidoEnUnaVenta,
} from './errores-de-una-venta.js';
import type { TipoDte } from './tipos-de-documento.js';

export const TIPOS_DTE_DE_UNA_VENTA = [
  'FACT',
  'FCAM',
  'FPEQ',
  'FCAP',
  'FARP',
  'FCRP',
  'FPEC',
  'FCPC',
] as const satisfies readonly (TipoDteDeUnaVenta & TipoDte)[];

/**
 * Lo propio de una factura que se transcribe desde una venta; lo demás (régimen, fecha de inicio, repetidos, período
 * declarado) son las reglas de cualquier documento del libro.
 * @throws TipoDeFacturaNoAdmitidoEnUnaVenta o FechaDeFacturaFutura.
 */
export function exigirFacturaDeUnaVenta(factura: { tipoDte: string; fechaEmision: string }, hoy: string): void {
  if (!(TIPOS_DTE_DE_UNA_VENTA as readonly string[]).includes(factura.tipoDte)) {
    throw new TipoDeFacturaNoAdmitidoEnUnaVenta();
  }
  if (factura.fechaEmision > hoy) throw new FechaDeFacturaFutura();
}

/**
 * Quién puede dar de baja un documento: el que nació de una venta, solo la venta; el que no, nunca la venta.
 * @throws FacturaDeUnaVenta o FacturaQueNoEsDeUnaVenta.
 */
export function exigirBajaDesdeSuOrigen(hechos: { deUnaVenta: boolean }, desdeLaVenta: boolean): void {
  if (hechos.deUnaVenta === desdeLaVenta) return;
  if (hechos.deUnaVenta) throw new FacturaDeUnaVenta();
  throw new FacturaQueNoEsDeUnaVenta();
}

import { TipoDeCambio } from '../../compartido/dominio/tipo-de-cambio.js';
import { CompraMayorQueVenta } from './errores.js';

/**
 * La regla del ingreso manual: con las dos, la compra no supera la venta (iguales se aceptan). La carga del Banguat
 * tiene su propia regla, con el diferencial máximo, en `cruces-del-banguat.ts`.
 * @throws CompraMayorQueVenta
 */
export function exigirCompraHastaLaVenta(compra: string | null, venta: string | null): void {
  if (compra === null || venta === null) return;
  if (TipoDeCambio.crear(compra).escalado > TipoDeCambio.crear(venta).escalado) throw new CompraMayorQueVenta();
}

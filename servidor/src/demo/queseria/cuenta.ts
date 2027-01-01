/** Las cuentas de la tina del caso F, que es la que se anota en vivo. Puro, en centavos. */
import { CASO_F, IMPUESTO_POR_MIL, LECHE_POR_LOTE, LITROS_POR_LOTE, precioDe, type CodigoDeProducto } from './datos.js';

export interface CuentaDeLaTina {
  /** Lo que se vendería todo, a los precios del ejemplo. */
  venta: number;
  leche: number;
  /** El 5 % del pequeño contribuyente sobre lo vendido. */
  impuesto: number;
  /** Lo que queda antes de otros gastos. */
  queda: number;
  litrosPorLibraDeQueso: string;
}

export function cuentaDelCasoF(): CuentaDeLaTina {
  const codigos = Object.keys(CASO_F) as CodigoDeProducto[];
  const venta = codigos.reduce((total, codigo) => total + precioDe(codigo) * CASO_F[codigo], 0);
  const impuesto = Math.round((venta * IMPUESTO_POR_MIL) / 1000);
  return {
    venta,
    leche: LECHE_POR_LOTE,
    impuesto,
    queda: venta - LECHE_POR_LOTE - impuesto,
    litrosPorLibraDeQueso: (LITROS_POR_LOTE / CASO_F.QUESO).toFixed(2),
  };
}

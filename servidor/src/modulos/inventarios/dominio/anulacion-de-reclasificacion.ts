import type { ClaseDeDocumento } from './documento.js';

/** El único módulo cuyo ajuste o salida especial se puede anular desde Inventarios: la venta anulada ya terminó. */
const MODULO_DE_LA_VENTA_ANULADA = 'cuentas-por-cobrar';

/**
 * La segunda excepción a S-21 (J-P1): el ajuste o la salida especial que dejó una venta anulada se anula desde
 * Inventarios, porque su origen ya no mandará otra orden. La salida por venta y la devolución, nunca.
 */
export function quedoDeUnaVentaAnulada(documento: { clase: ClaseDeDocumento; moduloDeOrigen: string | null }): boolean {
  const { clase, moduloDeOrigen } = documento;
  return (clase === 'ajuste' || clase === 'salida_especial') && moduloDeOrigen === MODULO_DE_LA_VENTA_ANULADA;
}

/** Lo que hay que saber antes y después de anular uno de esos documentos: la existencia vuelve a subir. */
export function avisoAlAnularUnaReclasificacion({ bodega, fecha }: { bodega: string; fecha: string }): string {
  const dia = fecha.split('-').reverse().join('/');
  return `Al anularlo, la mercadería vuelve a contar como existencia en ${bodega}. Hágalo solo si apareció, si nunca se perdió o si la causa está equivocada. Si no está en la bodega, registre enseguida el ajuste o la salida especial que corresponde, con fecha ${dia}. Si ya emitió su factura, anúlela en su certificador o consulte a su contador. La venta sigue anulada.`;
}

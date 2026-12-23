/** El ajuste o la salida especial que dejó una venta anulada: se anula desde Inventarios, avisando antes. */
import { formatearFecha } from '@/modulos/core/utilidades/formato';

export const MODULO_DE_LA_VENTA_ANULADA = 'cuentas-por-cobrar';

/** Lo que se lee antes de confirmar su anulación; el servidor responde con el mismo texto. */
export function avisoAlAnularUnaReclasificacion({ bodega, fecha }: { bodega: string | null; fecha: string }): string {
  return `Al anularlo, la mercadería vuelve a contar como existencia en ${bodega ?? 'la bodega'}. Hágalo solo si apareció, si nunca se perdió o si la causa está equivocada. Si no está en la bodega, registre enseguida el ajuste o la salida especial que corresponde, con fecha ${formatearFecha(fecha)}. Si ya emitió su factura, anúlela en su certificador o consulte a su contador. La venta sigue anulada.`;
}

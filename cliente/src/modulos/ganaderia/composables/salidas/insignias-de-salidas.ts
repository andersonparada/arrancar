import type { Baja } from '../../servicios/bajas.api';
import type { Venta } from '../../servicios/ventas.api';

/** La marca de la tarjeta de una venta vigente: sin documento, vencida o con el documento anulado; nada si está en regla. */
export function insigniaDeVenta(
  venta: Pick<Venta, 'estado' | 'sinDocumento' | 'enRojo' | 'documentoAnulado'>,
): string | undefined {
  if (venta.estado !== 'vigente') return undefined;
  if (venta.sinDocumento) return venta.enRojo ? 'Documento vencido' : 'Sin documento';
  return venta.documentoAnulado ? 'Documento anulado' : undefined;
}

/** La marca de la tarjeta de una baja vigente según su soporte; nada si no lo necesita o lo tiene. */
export function insigniaDeBaja(baja: Pick<Baja, 'estado' | 'soporte'>): string | undefined {
  if (baja.estado !== 'vigente') return undefined;
  if (baja.soporte === 'sin_soporte') return 'Sin soporte';
  return baja.soporte === 'debil' ? 'Soporte débil' : undefined;
}

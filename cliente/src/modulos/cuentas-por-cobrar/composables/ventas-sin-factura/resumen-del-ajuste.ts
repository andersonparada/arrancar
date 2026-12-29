/** El mes que se propone y lo que se va a ajustar de las ventas sin factura. Sin Vue. */
import { aCentavos, centavosATexto } from '@/modulos/core/utilidades/conversion-de-montos';
import type { VentaSinFactura } from '../../servicios/ventas-sin-factura.api';

/** El mes anterior al de la fecha dada («2026-01-05» propone «2025-12»): solo se ajusta un mes terminado. */
export function mesAnterior(hoy: Date): string {
  const anterior = new Date(hoy.getFullYear(), hoy.getMonth() - 1, 1);
  return `${anterior.getFullYear()}-${String(anterior.getMonth() + 1).padStart(2, '0')}`;
}

const sumar = (ventas: VentaSinFactura[], campo: 'total' | 'ivaExigible') =>
  centavosATexto(ventas.reduce((suma, venta) => suma + (aCentavos(venta[campo]) ?? 0), 0));

export function resumenDelAjuste(ventas: readonly VentaSinFactura[]) {
  const porAjustar = ventas.filter((venta) => !venta.ajustada);
  return {
    cuantas: porAjustar.length,
    total: sumar(porAjustar, 'total'),
    iva: sumar(porAjustar, 'ivaExigible'),
  };
}

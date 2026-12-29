import type { Venta } from '../../servicios/ventas.api';
import { numeroDeFactura } from '../venta-con-factura/detalles-de-factura';

/** Título de la ficha: la factura si ya la hay; si está por certificarse, el número interno; si no, el comprobante. */
export function tituloDeVenta(venta: Venta, tituloDelComprobante: string): string {
  if (venta.factura) return `Factura ${venta.factura.tipoDte} ${numeroDeFactura(venta.factura)}`;
  if (venta.facturaElectronica) return `Venta No. ${venta.numero}`;
  return `${tituloDelComprobante} No. ${venta.numeroImpreso ?? venta.numero}`;
}

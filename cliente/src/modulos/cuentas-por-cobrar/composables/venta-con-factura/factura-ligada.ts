/**
 * Lo propio de registrar la factura de ventas ya anotadas sin factura, sin Vue: no lleva renglones ni pago, porque eso
 * ya quedó anotado (VCJ-9).
 */
import { sinMiles } from '@/modulos/core/utilidades/numero-escrito';
import type { RespuestaSobreLasVentas } from '@/modulos/core/utilidades/ventas-anotadas';
import type { TipoDeFactura, VentaConFacturaPedida } from '../../servicios/tipos-de-venta-con-factura';
import { problemaDeLosDatos, type FacturaEnEdicion } from './edicion-de-factura';

export interface DondeSeRegistra {
  cajaId: string;
  clienteId: string;
  claveDeIdempotencia: string;
  tipoConfirmado: boolean;
}

export function facturaDeVentasAnotadas(
  factura: FacturaEnEdicion,
  donde: DondeSeRegistra,
  respuesta: RespuestaSobreLasVentas,
): VentaConFacturaPedida {
  return {
    ...donde,
    tipoDte: factura.tipoDte as TipoDeFactura,
    serie: factura.serie.trim(),
    numero: factura.numero.trim(),
    autorizacion: factura.autorizacion.trim(),
    fechaDeEmision: factura.fechaDeEmision,
    total: sinMiles(factura.total).trim(),
    localidadId: factura.localidadId ?? '',
    condicion: 'contado',
    lineas: [],
    pagos: [],
    ...respuesta,
  };
}

/** Lo que falta para poder elegir las ventas de la factura: sus datos, no sus renglones. */
export function faltaParaElegirVentas(factura: FacturaEnEdicion, cajaId: string | null): string | null {
  return problemaDeLosDatos(factura) ?? (cajaId ? null : 'Elija la caja.');
}

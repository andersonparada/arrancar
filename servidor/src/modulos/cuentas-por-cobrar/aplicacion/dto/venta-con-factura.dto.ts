import type { TipoDteDeUnaVenta } from '../../../core/contratos/libro-de-ventas-facturas-de-venta.contratos.js';
import type { LineaPedida } from '../../dominio/calculo-de-lineas.js';
import type { SolicitudDeVenta } from './venta.dto.js';

/** La factura hecha en otro sistema, tal como se escribe al registrar la venta. */
export interface FacturaEscrita {
  tipoDte: TipoDteDeUnaVenta;
  serie: string;
  numero: string;
  autorizacion: string;
  fechaDeEmision: string;
  localidadId: string;
  /** El total impreso en la factura: las líneas deben sumarlo al centavo. */
  total: string;
  /** Confirma un tipo que no es el del régimen del mes: así dice la factura. */
  tipoConfirmado?: boolean;
}

/** La venta de lo que ampara esa factura: cliente, líneas con su precio, condición y pagos. */
export type SolicitudDeVentaConFactura = FacturaEscrita &
  Pick<
    SolicitudDeVenta,
    | 'cajaId'
    | 'claveDeIdempotencia'
    | 'pagos'
    | 'autorizacionDeCobroDirectoId'
    | 'autorizacionDeLoteVencidoId'
    | 'motivoDeLoteVencido'
    | 'motivoDeLoteVencidoTexto'
    | 'autorizacionDeLimiteId'
  > & {
    clienteId: string;
    condicion: NonNullable<SolicitudDeVenta['condicion']>;
    lineas: (LineaPedida & { precioUnitario: string })[];
  };

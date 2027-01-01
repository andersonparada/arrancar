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
  /** «Sí, es de estas ventas ya anotadas»: la factura las cubre y no se crea otra venta. */
  ventasAnotadas?: string[] | null;
  /** Son las ventas pequeñas del día (D1-i), y por qué no cuadra o cubre varios días. */
  facturaDelDia?: boolean;
  motivoDeLaFacturaDelDia?: string | null;
  /** «No, es otra venta». */
  esOtraVenta?: boolean;
  /** El mes del IVA y del ISR de lo ya anotado, y su porqué. */
  fechaDelImpuesto?: string | null;
  motivoDelImpuesto?: string | null;
}

/** Lo único que se responde al ligar una venta que quien factura no puede abrir (la de otra caja). */
export interface VentaLigadaSinAcceso {
  id: string;
  numero: string;
  documentoDeLibroId: string;
  sinAcceso: true;
  avisos: string[];
}

/** Lo de una factura que cubre ventas ya anotadas: sin cliente si la venta no lo tenía. */
export type FacturaPorLigar = Omit<FacturaEscrita, 'localidadId' | 'esOtraVenta'> & {
  clienteId: string | null;
  localidadId: string | null;
};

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

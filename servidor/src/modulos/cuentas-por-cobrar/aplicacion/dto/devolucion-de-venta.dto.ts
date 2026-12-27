import type { CausaDeAnulacionDeFactura } from '../../dominio/anulacion-de-venta-con-factura.js';
import type { DestinoDelSobrante } from '../../dominio/dinero-de-una-devolucion.js';
import type { LineaPedida } from '../../dominio/devolucion-de-venta.js';

/** La nota de crédito (o de abono) ya emitida en otro sistema para lo que se devuelve de una venta con factura. */
export interface NotaDeLaDevolucion {
  tipoDte: 'NCRE' | 'NABN';
  serie: string;
  numero: string;
  autorizacion: string;
  fechaDeEmision: string;
  /** Lo que dice la nota: debe ser igual a lo que vuelve. */
  total: string;
  /** El IVA del DTE; sin dato, el calculado. */
  iva?: string | null | undefined;
}

/** Lo que se pide al devolver parte (o todo) de una venta. */
export interface SolicitudDeDevolucionDeVenta {
  ventaId: string;
  claveDeIdempotencia: string;
  lineas: LineaPedida[];
  motivo: string;
  /** Qué hacer con lo que sobra después de bajar la deuda; sin elegir, solo sirve si hay una salida posible. */
  destino?: DestinoDelSobrante | null | undefined;
  /** El medio con que se entrega el dinero. */
  medioId?: string | null | undefined;
  referencia?: string | null | undefined;
  recibidoPor?: string | null | undefined;
  /** El cheque con que se pagó ya se cobró: sin eso, lo pagado con cheque solo queda a favor. */
  chequeConfirmado?: boolean | undefined;
  /** De una venta sin caja que se devuelve por Bancos: la chequera o la cuenta. */
  chequeraId?: string | undefined;
  cuentaBancariaId?: string | undefined;
  noNegociable?: boolean | undefined;
  /** Obligatoria si la venta tiene factura. */
  nota?: NotaDeLaDevolucion | null | undefined;
  autorizacionId?: string | null | undefined;
  /** La aceptación del responsable del turno, si el turno es de otra persona. */
  autorizacionDeAceptacionId?: string | null | undefined;
}

export interface DevolucionDeVentaDto {
  id: string;
  ventaId: string;
  numero: number;
  anioDeNumero: number;
  fecha: string;
  clase: 'formal' | 'control';
  total: string;
  aLaDeuda: string;
  entregado: string;
  aFavor: string;
  referencia: string | null;
  recibidoPor: string | null;
  motivo: string;
  estado: 'vigente' | 'anulada';
  fechaDeAnulacion: string | null;
  motivoDeAnulacion: string | null;
  lineas: Array<{ lineaDeVentaId: string; descripcion: string; cantidad: string; monto: string }>;
  avisos?: string[];
}

/** Lo que la pantalla necesita para armar la devolución de una venta. */
export interface DatosParaDevolverDto {
  ventaId: string;
  clase: 'formal' | 'control';
  numeroImpreso: string | null;
  fecha: string;
  nombreDelCliente: string;
  total: string;
  /** Lo que todavía se debe de esta venta: la devolución lo baja primero. */
  deudaDeLaVenta: string;
  lineas: Array<{
    lineaId: string;
    lineaDeComboId: string | null;
    descripcion: string;
    tipo: string;
    vendida: string;
    devuelta: string;
    porDevolver: string;
    total: string;
    devuelto: string;
    salidas: Array<{ movimientoDeSalidaId: string; lote: string | null; porDevolver: string }>;
  }>;
  destinosPosibles: DestinoDelSobrante[];
  pagadaConCheque: boolean;
  plazoVencido: boolean;
  montoSinAutorizacion: string;
}

export interface SolicitudDeAnulacionDeDevolucion {
  devolucionId: string;
  motivo: string;
  autorizacionId?: string | undefined;
  /** Solo si la venta tiene factura: qué pasó con la nota. */
  causa?: CausaDeAnulacionDeFactura | null | undefined;
  /** `AAAA-MM-DD`, el día en que la SAT anuló la nota. */
  fechaDeAnulacionSat?: string | null | undefined;
}

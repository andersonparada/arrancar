import type { CausaConcreta, DestinoGuardado, MercaderiaDeAnulacion } from '../../dominio/descarga-de-venta.js';
import type { LineaPedida } from '../../dominio/calculo-de-lineas.js';
import type { MotivoAdmitido } from '../../dominio/motivo-y-fecha-de-venta.js';
import type { PagoPedido } from '../../dominio/pagos-de-venta.js';

/** Lo que se recibe para registrar una venta de contado de control, ya validado en su forma. Nunca lleva precios. */
export interface SolicitudDeVenta {
  cajaId: string;
  formaId: string;
  /** Lo genera quien abre la venta; sirve para que un reintento no la duplique (§4.7). */
  claveDeIdempotencia: string;
  /** Nulo: «Cliente de mostrador». */
  clienteId: string | null;
  lineas: LineaPedida[];
  pagos: PagoPedido[];
  motivoDeControl: MotivoAdmitido | null;
  motivoDeControlTexto: string | null;
  /** Nulo: hoy. Otra fecha exige `ventas.retrofechar` y su motivo. */
  fecha: string | null;
  motivoDeRetrofecha: string | null;
  /** La autorización de un encargado para un descuento sobre el tope sin permiso (`descuento`). */
  autorizacionDeDescuentoId: string | null;
  /** La autorización de una segunda persona para retrofechar a un año anterior (`retrofechar_a_anio_cerrado`). */
  autorizacionDeRetrofechaId: string | null;
  /** La autorización de una segunda persona para una venta de la caja directa sobre el tope (`cobro_directo_sobre_tope`). */
  autorizacionDeCobroDirectoId: string | null;
}

/** Lo que se recibe para anular una venta. */
export interface SolicitudDeAnulacion {
  ventaId: string;
  motivo: string;
  /** La autorización de una segunda persona (`anular_venta`), o la autoaprobada de un negocio de una sola persona. */
  autorizacionId: string;
  /** «¿Volvió la mercadería?»; obligatoria si la venta lleva mercadería (§11.2). */
  mercaderia?: MercaderiaDeAnulacion | null;
}

export interface LineaDeVentaDto {
  id: string;
  orden: number;
  /** La línea del combo a la que pertenece, si es un componente. */
  lineaDeComboId: string | null;
  productoId: string;
  descripcion: string;
  tipo: string;
  descarga: string;
  cantidad: string;
  precioUnitario: string;
  descuento: string;
  total: string;
  claseFiscal: string;
  /** `pendiente`: se vendió sin existencia y está por descargar. */
  estadoDeDescarga: string;
}

export interface PagoDeVentaDto {
  id: string;
  medioId: string;
  medio: string;
  monto: string;
  recibido: string | null;
  vuelto: string | null;
  referencia: string | null;
  bancoDelCheque: string | null;
  vigente: boolean;
}

/** El ajuste o la salida especial que reemplazó la salida de una venta anulada; nunca lleva costos. */
export interface DocumentoDeInventarioDeVentaDto {
  documentoId: string;
  clase: 'ajuste' | 'salida_especial';
  /** El del ajuste, si lo hay; si no, el de la salida especial. */
  numero: number;
  estado: 'vigente' | 'anulado';
  ajusteId: string | null;
  requiereFactura: boolean;
}

/** Una venta tal como la ve el usuario; el dinero viaja como texto. */
export interface VentaDto {
  id: string;
  cajaId: string;
  turnoId: string | null;
  formaId: string;
  clase: 'formal' | 'control';
  numero: number;
  anioDeNumero: number;
  /** «CV-000123», tal como se imprime; nunca lleva la palabra «serie» (§25.6). */
  numeroImpreso: string | null;
  vendidaEn: string;
  fecha: string;
  entrega: 'entregada' | 'pendiente';
  clienteId: string | null;
  nombreDelCliente: string;
  condicion: 'contado' | 'credito' | 'mixto';
  subtotal: string;
  descuento: string;
  total: string;
  motivoDeControl: string | null;
  motivoDeControlTexto: string | null;
  estado: 'vigente' | 'anulada';
  fechaDeAnulacion: string | null;
  motivoDeAnulacion: string | null;
  /** Nulo: vigente o anulada sin mercadería. */
  destinoDeLaMercaderia: DestinoGuardado | null;
  causaDelDestino: CausaConcreta | null;
  /** Vacía si quien mira no ve la bodega. */
  documentosDeInventario: DocumentoDeInventarioDeVentaDto[];
  vendidaPor: string;
  /** El nombre de usuario de quien vendió, para el comprobante; el id interno no se muestra. */
  vendidaPorUsuario: string;
  lineas: LineaDeVentaDto[];
  pagos: PagoDeVentaDto[];
  /** Solo al anular: lo que quien anula debe saber sobre la mercadería. */
  avisos?: string[];
}

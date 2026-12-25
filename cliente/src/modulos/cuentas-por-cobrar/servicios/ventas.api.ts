import type { MotivoDeVencido } from '../composables/lotes-vencidos';
import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import type { AnticipoSolicitado, ReciboDeCobro } from './tipos-de-cobros';
import type { DestinoDeLaMercaderia, DocumentoDeInventarioDeVenta, MercaderiaDeAnulacion } from './tipos-de-mercaderia';

export type * from './tipos-de-mercaderia';

export type TipoDeDescuento = 'monto' | 'porcentaje';
export type MotivoDeControl = 'contingencia' | 'pendiente_de_fel' | 'otro' | 'pedido_sin_entrega';
export type CondicionDeVenta = 'contado' | 'credito' | 'mixto';
/** `pendiente` es un pedido: se entrega después. */
export type EntregaDeVenta = 'entregada' | 'pendiente';

/** Una línea de la venta: producto y cantidad; nunca un precio, el servidor lo pone (S-09). */
export interface LineaPedida {
  productoId: string;
  /** Solo si el artículo maneja lotes. */
  loteId?: string;
  /** El menú del día con cuyo precio se vende; sin él se cobra el precio del producto. */
  menuId?: string;
  cantidad: string;
  descuento: { tipo: TipoDeDescuento; valor: string } | null;
}

export interface PagoPedido {
  medioId: string;
  monto: string;
  recibido?: string | null;
  referencia?: string | null;
  bancoDelCheque?: string | null;
}

/** Lo que se manda para registrar una venta de control. */
export interface VentaPedida {
  cajaId: string;
  formaId: string;
  /** La genera quien abre la venta: un reintento no la duplica. */
  claveDeIdempotencia: string;
  lineas: LineaPedida[];
  pagos: PagoPedido[];
  motivoDeControl?: MotivoDeControl | null;
  motivoDeControlTexto?: string | null;
  autorizacionDeDescuentoId?: string | null;
  autorizacionDeCobroDirectoId?: string | null;
  autorizacionDeLoteVencidoId?: string | null;
  motivoDeLoteVencido?: MotivoDeVencido | null;
  motivoDeLoteVencidoTexto?: string | null;
  /** Sin él, «Cliente de mostrador». */
  clienteId?: string;
  condicion?: CondicionDeVenta;
  entrega?: EntregaDeVenta;
  /** Solo un pedido con pago: qué se anticipa. */
  anticipo?: AnticipoSolicitado;
  autorizacionDeLimiteId?: string | null;
}

/** Lo que se manda para entregar un pedido. */
export interface EntregaPedida {
  pagos: PagoPedido[];
  motivoDeControl: MotivoDeControl | null;
  motivoDeControlTexto: string | null;
  lotes: { lineaId: string; loteId: string }[];
  autorizacionDeLimiteId: string | null;
  autorizacionDeLoteVencidoId?: string | null;
  motivoDeLoteVencido?: MotivoDeVencido | null;
  motivoDeLoteVencidoTexto?: string | null;
  /** Solo en la venta directa: lo que se cobra al entregar sobre el tope. */
  autorizacionDeCobroDirectoId?: string | null;
}

/** Un pedido que todavía no se entrega. */
export interface PedidoPendiente {
  id: string;
  cajaId: string;
  numeroImpreso: string | null;
  fecha: string;
  nombreDelCliente: string;
  condicion: CondicionDeVenta;
  total: string;
  anticipado: string;
}

export interface LineaDeVenta {
  id: string;
  orden: number;
  lineaDeComboId: string | null;
  productoId: string;
  descripcion: string;
  cantidad: string;
  precioUnitario: string;
  descuento: string;
  total: string;
  /** `pendiente`: se vendió sin existencia y está por descargar. */
  estadoDeDescarga: 'no_aplica' | 'pendiente' | 'hecha' | 'revertida';
}

export interface PagoDeVenta {
  id: string;
  medio: string;
  monto: string;
  recibido: string | null;
  vuelto: string | null;
  referencia: string | null;
  vigente: boolean;
  /** El turno donde entró; nulo en la venta directa. */
  turno?: NumeroDeTurno | null;
  /** Devuelto desde otro turno al anular la venta. */
  devuelto?: { fecha: string; turnoId: string; turno: NumeroDeTurno; referencia: string | null } | null;
  /** Solo en la venta directa anulada. */
  referenciaDeDevolucion?: string | null;
  recibioLaDevolucion?: string | null;
  /** El cheque de este pago fue rechazado: no cuenta como pagado ni se devuelve. */
  chequeRechazado?: boolean;
}

export interface NumeroDeTurno {
  numero: number;
  anioDeNumero: number;
}

export interface Venta {
  id: string;
  cajaId: string;
  turnoId: string | null;
  formaId: string;
  clase: 'formal' | 'control';
  numero: number;
  numeroImpreso: string | null;
  vendidaEn: string;
  fecha: string;
  nombreDelCliente: string;
  condicion: CondicionDeVenta;
  entrega: EntregaDeVenta;
  clienteId: string | null;
  motivoDeControl: MotivoDeControl | null;
  subtotal: string;
  descuento: string;
  total: string;
  estado: 'vigente' | 'anulada';
  fechaDeAnulacion: string | null;
  motivoDeAnulacion: string | null;
  /** `null` en una venta vigente o anulada sin mercadería. */
  destinoDeLaMercaderia: 'volvio' | NonNullable<DestinoDeLaMercaderia['causa']> | null;
  causaDelDestino: DestinoDeLaMercaderia['causaConcreta'];
  /** Vacía si quien mira no ve la bodega. */
  documentosDeInventario: DocumentoDeInventarioDeVenta[];
  vendidaPor: string;
  /** El nombre y apellido de quien vendió; es lo que se imprime en el comprobante. */
  vendidaPorNombre: string;
  /** Solo en un pedido pendiente: la entrega exigirá elegir el motivo de control. */
  pideMotivoAlEntregar?: boolean;
  lineas: LineaDeVenta[];
  pagos: PagoDeVenta[];
  /** Lo que quien registra, entrega o anula debe saber (mercadería, límite de crédito, anticipo). */
  avisos?: string[];
  /** Al registrar o entregar: los recibos de pago que nacieron de la venta. */
  recibos?: ReciboDeCobro[];
}

export interface ParteDeDevolucion {
  pagoId: string;
  devueltoCon:
    'efectivo' | 'mismo_cheque' | 'transferencia' | 'tarjeta' | 'cheque_de_la_empresa' | 'otro' | 'no_se_cobro';
  referencia?: string | null;
}

export interface DevolucionPedida {
  referencia: string | null;
  recibio: string | null;
  /** Solo en la venta sin caja: con qué se regresó cada pago. */
  partes?: ParteDeDevolucion[];
}

export interface AnulacionPedida {
  motivo: string;
  autorizacionId: string;
  mercaderia: MercaderiaDeAnulacion | null;
  devolucion?: DevolucionPedida | null;
  autorizacionDeDevolucionId?: string | null;
}

export interface DatosParaAnularVenta {
  delPasado: boolean;
  faltaPermiso: boolean;
  necesitaTurno: boolean;
  cajaEncendida: boolean;
  turnoId: string | null;
  responsable: { id: string; nombre: string } | null;
  esDirecta: boolean;
  pideReferencia: boolean;
  devuelveCheque: boolean;
  conBancos: boolean;
  /** El efectivo guardado no cubre lo cobrado en efectivo de esta venta sin caja. */
  efectivoNoAlcanza?: boolean;
  pagos: {
    pagoId: string;
    esCheque: boolean;
    referencia: string | null;
    bancoDelCheque: string | null;
    medioId: string;
    medio: string;
    esEfectivo: boolean;
    monto: string;
    destino: 'deja_de_contar' | 'se_devuelve' | 'se_entrega';
  }[];
}

const RUTA = '/cuentas-por-cobrar/ventas';

export class ApiVentas {
  constructor(private readonly http: ClienteHttp) {}

  registrar(venta: VentaPedida) {
    return this.http.crear<Venta>(RUTA, venta);
  }

  recibos(ventaId: string) {
    return this.http.obtener<ReciboDeCobro[]>(`${RUTA}/${ventaId}/recibos`);
  }

  pedidos() {
    return this.http.obtener<PedidoPendiente[]>('/cuentas-por-cobrar/mostrador/pedidos');
  }

  entregar(ventaId: string, entrega: EntregaPedida) {
    return this.http.crear<Venta>(`${RUTA}/${ventaId}/entregar`, entrega);
  }

  obtener(ventaId: string) {
    return this.http.obtener<Venta>(`${RUTA}/${ventaId}`);
  }

  /** Sube el acta o la denuncia de una merma, antes de anular. */
  subirSoporteDeMerma(archivo: File) {
    return this.http.subir<{ archivoId: string }>(`${RUTA}/soportes-de-merma`, archivo);
  }

  anular(ventaId: string, datos: AnulacionPedida) {
    return this.http.crear<Venta>(`${RUTA}/${ventaId}/anular`, datos);
  }

  /** Lo que hay que saber antes de anular: permiso, turno, aceptación y qué pasa con cada pago. */
  datosParaAnular(ventaId: string) {
    return this.http.obtener<DatosParaAnularVenta>(`${RUTA}/${ventaId}/anulacion`);
  }
}

export const apiVentas = new ApiVentas(clienteHttp);

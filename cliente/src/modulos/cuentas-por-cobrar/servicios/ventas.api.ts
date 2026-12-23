import type { MotivoDeVencido } from '../composables/lotes-vencidos';
import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import type { AnticipoSolicitado, ReciboDeCobro } from './tipos-de-cobros';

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

/** La respuesta a «¿Volvió la mercadería?» al anular; la causa solo cuenta si no volvió. */
export interface DestinoDeLaMercaderia {
  volvio: boolean;
  causa: 'error_de_registro' | 'merma' | 'salida_especial' | null;
  causaConcreta:
    | 'perecedero_o_vencimiento'
    | 'caso_fortuito'
    | 'robo_o_hurto'
    | 'sin_causa_exceptuada'
    | 'retiro_del_dueno'
    | 'donacion'
    | 'muestra'
    | null;
}

export interface PagoDeVenta {
  id: string;
  medio: string;
  monto: string;
  recibido: string | null;
  vuelto: string | null;
  referencia: string | null;
  vigente: boolean;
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
  vendidaPor: string;
  /** El nombre de usuario de quien vendió; es lo que se imprime en el comprobante. */
  vendidaPorUsuario: string;
  lineas: LineaDeVenta[];
  pagos: PagoDeVenta[];
  /** Lo que quien registra, entrega o anula debe saber (mercadería, límite de crédito, anticipo). */
  avisos?: string[];
  /** Al registrar o entregar: los recibos de pago que nacieron de la venta. */
  recibos?: ReciboDeCobro[];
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

  anular(ventaId: string, datos: { motivo: string; autorizacionId: string; mercaderia: DestinoDeLaMercaderia | null }) {
    return this.http.crear<Venta>(`${RUTA}/${ventaId}/anular`, datos);
  }
}

export const apiVentas = new ApiVentas(clienteHttp);

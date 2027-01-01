import type { FacturaElectronica } from './factura-electronica.api';
import type { MotivoDeVencido } from '../composables/lotes-vencidos';
import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import type { AnticipoSolicitado, ReciboDeCobro } from './tipos-de-cobros';
import type { AnulacionPedida, DatosParaAnularVenta } from './tipos-de-anulacion-de-venta';
import type {
  FacturaDeVenta,
  TiposDeFactura,
  VentaConFacturaPedida,
  VentaLigadaSinAcceso,
} from './tipos-de-venta-con-factura';
import type { ConsultaDeVentas, PaginaDeVentas } from './tipos-de-lista-de-ventas';
import type { DestinoDeLaMercaderia, DocumentoDeInventarioDeVenta } from './tipos-de-mercaderia';

export type * from './tipos-de-lista-de-ventas';
export type * from './tipos-de-mercaderia';
export type * from './tipos-de-venta-con-factura';
export type * from './tipos-de-anulacion-de-venta';

export type TipoDeDescuento = 'monto' | 'porcentaje';
export type MotivoDeControl = 'contingencia' | 'pendiente_de_fel' | 'otro' | 'pedido_sin_entrega';
export type CondicionDeVenta = 'contado' | 'credito' | 'mixto';
/** `pendiente` es un pedido: se entrega después. */
export type EntregaDeVenta = 'entregada' | 'pendiente';

/** Una línea de la venta: producto y cantidad; el precio lo pone el servidor, salvo quien puede escribirlo (S-09). */
export interface OpcionPedida {
  /** El componente de un combo. */
  productoId?: string;
  renglonId: string;
  articulos: { articuloId: string; veces: string }[];
  sin: string;
}

export interface LineaPedida {
  productoId: string;
  /** Solo de lo que lleva lotes: cuánto sale de cada uno; `productoId`, el componente de un combo. */
  lotes?: { productoId: string; loteId: string; cantidad: string }[];
  /** «El lote no está en la lista»: los productos cuyo lote se elegirá al descargar. */
  lotesPorRegistrar?: string[];
  /** Lo elegido y quitado de lo que se hace al momento, para toda la línea. */
  opciones?: OpcionPedida[];
  /** El menú del día con cuyo precio se vende; sin él se cobra el precio del producto. */
  menuId?: string;
  cantidad: string;
  /** El precio escrito al vender, solo si no es el normal. */
  precioAlVender?: string;
  /** «Deme Q25»: lo que se cobra por la línea; `cantidad` es la de ese monto. */
  monto?: string;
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
  /** Solo con forma de certificador: la venta se manda a la ruta que pide la factura. */
  nombreDelConsumidorFinal?: string | null;
}

/** Lo que se manda para entregar un pedido. */
export interface EntregaPedida {
  pagos: PagoPedido[];
  motivoDeControl: MotivoDeControl | null;
  motivoDeControlTexto: string | null;
  lotes: { lineaId: string; loteId: string; cantidad: string }[];
  /** «El lote no está en la lista», por línea del pedido. */
  lotesPorRegistrar?: string[];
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
  /** La clase del producto vendido (`servicio`, `articulo`…). */
  tipo: string;
  cantidad: string;
  precioUnitario: string;
  /** El precio normal ese día si al vender se escribió otro. */
  precioDeReferencia?: string | null;
  /** El precio se pactó en la venta. */
  precioPactado?: boolean;
  /** Se pidió por monto: cantidad por precio no da justo el total. */
  porMonto?: boolean;
  /** «lb», «l»: solo si se vendió por peso o volumen. */
  unidad?: string;
  descuento: string;
  total: string;
  /** `pendiente`: se vendió sin existencia y está por descargar. */
  estadoDeDescarga: 'no_aplica' | 'pendiente' | 'hecha' | 'revertida';
  /** `receta`: se hace al momento de venderlo. */
  descarga?: 'existencia' | 'receta' | 'ninguna';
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
  /** La factura con la que se ligó una venta anotada sin factura; `delDia`, la de las ventas pequeñas del día. */
  facturaLigada?: { documentoId: string; serie: string | null; numero: string; fecha: string; delDia?: boolean } | null;
  /** Solo en la ficha: si admite «Registrar su factura», desde qué día se entregó. */
  suFactura?: { entregadaEl: string } | null;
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
  /** Lo devuelto y todavía vigente, y lo que queda de la venta. */
  devuelto?: string;
  neto?: string;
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
  /** La factura de una venta formal; nulo en las de control. */
  factura?: FacturaDeVenta | null;
  /** Solo en una venta con certificador: en qué va su factura y qué se puede hacer. */
  facturaElectronica?: FacturaElectronica;
  /** Certificada, con la facturación electrónica apagada: solo se baja su XML. */
  soloQuedaElXml?: boolean;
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

  tiposDeFactura(fecha: string) {
    return this.http.obtener<TiposDeFactura>(`${RUTA}/tipos-de-factura`, { fecha });
  }

  registrarConFactura(venta: VentaConFacturaPedida) {
    return this.http.crear<Venta | VentaLigadaSinAcceso>(`${RUTA}/con-factura`, venta);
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

  listar(consulta: ConsultaDeVentas) {
    return this.http.obtener<PaginaDeVentas>(RUTA, { ...consulta });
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

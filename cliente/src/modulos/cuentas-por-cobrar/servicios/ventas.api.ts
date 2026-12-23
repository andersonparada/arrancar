import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';

export type TipoDeDescuento = 'monto' | 'porcentaje';
export type MotivoDeControl = 'contingencia' | 'pendiente_de_fel' | 'otro';

/** Una línea de la venta: producto y cantidad; nunca un precio, el servidor lo pone (S-09). */
export interface LineaPedida {
  productoId: string;
  /** Solo si el artículo maneja lotes. */
  loteId?: string;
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

/** Lo que se manda para registrar una venta de contado de control. */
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

/** La respuesta que se manda al anular: con su soporte si la salida por venta se reemplaza en Inventarios. */
export interface MercaderiaDeAnulacion extends DestinoDeLaMercaderia {
  /** El número y el archivo del acta o la denuncia de una merma. */
  soporteNumero?: string | null;
  soporteArchivoId?: string | null;
  /** El soporte escrito de una salida especial, obligatorio en ella. */
  soporte?: string | null;
  entregadoA?: string | null;
}

/** El ajuste o la salida especial que reemplazó la salida de una venta anulada; sin costos. */
export interface DocumentoDeInventarioDeVenta {
  documentoId: string;
  clase: 'ajuste' | 'salida_especial';
  numero: number;
  estado: 'vigente' | 'anulado';
  ajusteId: string | null;
  requiereFactura: boolean;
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
  condicion: 'contado' | 'credito' | 'mixto';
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
  /** El nombre de usuario de quien vendió; es lo que se imprime en el comprobante. */
  vendidaPorUsuario: string;
  lineas: LineaDeVenta[];
  pagos: PagoDeVenta[];
  /** Solo al anular: lo que conviene saber sobre la mercadería. */
  avisos?: string[];
}

const RUTA = '/cuentas-por-cobrar/ventas';

export class ApiVentas {
  constructor(private readonly http: ClienteHttp) {}

  registrar(venta: VentaPedida) {
    return this.http.crear<Venta>(RUTA, venta);
  }

  obtener(ventaId: string) {
    return this.http.obtener<Venta>(`${RUTA}/${ventaId}`);
  }

  /** Sube el acta o la denuncia de una merma, antes de anular. */
  subirSoporteDeMerma(archivo: File) {
    return this.http.subir<{ archivoId: string }>(`${RUTA}/soportes-de-merma`, archivo);
  }

  anular(ventaId: string, datos: { motivo: string; autorizacionId: string; mercaderia: MercaderiaDeAnulacion | null }) {
    return this.http.crear<Venta>(`${RUTA}/${ventaId}/anular`, datos);
  }
}

export const apiVentas = new ApiVentas(clienteHttp);

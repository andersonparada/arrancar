import type { CondicionDeVenta } from '../../dominio/condicion-de-venta.js';
import type { LineaPorDescargar } from '../../dominio/descarga-de-venta.js';
import type { MotivoAdmitido } from '../../dominio/motivo-y-fecha-de-venta.js';
import type { ClaseDeCaja } from '../../dominio/caja.js';
import type { LoteParaGuardar, PagoParaGuardar } from './puertos-de-ventas.js';

export interface LineaDePedido extends Omit<LineaPorDescargar, 'loteId' | 'lineaId' | 'lotePorRegistrar'> {
  id: string;
  productoId: string;
  tipo: string;
  claseFiscal: string;
  conceptoDeIngresoId: string | null;
  total: string;
  lineaDeComboId: string | null;
}

/** Lo que hace falta para entregar un pedido; la fila queda bloqueada. */
export interface PedidoPorEntregar {
  id: string;
  estado: 'vigente' | 'anulada';
  entrega: 'entregada' | 'pendiente';
  clase: 'formal' | 'control';
  /** `por_certificar`: un pedido que se factura con el certificador. */
  estadoFiscal: string;
  condicion: CondicionDeVenta;
  cajaId: string;
  claseDeCaja: ClaseDeCaja;
  vendidaPor: string;
  clienteId: string | null;
  numeroImpreso: string;
  formaId: string;
  nombreDelCliente: string;
  fecha: string;
  total: string;
  descuento: string;
  inscritaAlVender: boolean;
  regimenIva: string | null;
  regimenIsr: string | null;
  fotoFiscal: Record<string, unknown>;
  motivoDeControl: MotivoAdmitido | null;
  motivoDeControlTexto: string | null;
  lineas: LineaDePedido[];
  /** Los pagos vigentes: el anticipo. */
  pagadoEnCentavos: number;
}

/** Lo de la empresa que la venta toma el día en que se entrega (§4.5, CV-12). */
export interface DatosFiscalesDeLaEntrega {
  inscritaAlVender: boolean;
  regimenIva: string | null;
  regimenIsr: string | null;
  fotoFiscal: Record<string, unknown>;
}

export interface DatosDeLaEntrega extends DatosFiscalesDeLaEntrega {
  entregadaEn: Date;
  fechaDeEntrega: string;
  motivoDeControl: MotivoAdmitido | null;
  motivoDeControlTexto: string | null;
  documentoDeInventarioId: string | null;
  costoAlRegistrar: string | null;
  lineas: { id: string; estado: 'hecha' | 'pendiente'; costo: string | null; documentoDeInventarioId: string | null }[];
  lotes: LoteParaGuardar[];
}

/** Un pedido que todavía no se entrega, para encontrarlo en el mostrador. */
export interface PedidoPendiente {
  id: string;
  cajaId: string;
  numeroImpreso: string | null;
  fecha: string;
  nombreDelCliente: string;
  condicion: 'contado' | 'credito' | 'mixto';
  total: string;
  anticipado: string;
}

export interface RepositorioDePedidos {
  /** Los pedidos vigentes sin entregar de las cajas que ve el usuario, el más antiguo primero. */
  pendientes(): Promise<PedidoPendiente[]>;
  bloquear(ventaId: string): Promise<PedidoPorEntregar | null>;
  entregar(ventaId: string, datos: DatosDeLaEntrega): Promise<void>;
  /** Los pagos que se reciben al entregar: en el turno abierto de la caja del pedido, o sin turno en la directa. */
  agregarPagos(pedido: PedidoPorEntregar, turnoId: string | null, pagos: readonly PagoParaGuardar[]): Promise<void>;
}

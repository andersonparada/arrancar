import type { CondicionDeVenta } from '../../dominio/condicion-de-venta.js';
import type { LineaPorDescargar } from '../../dominio/descarga-de-venta.js';
import type { MotivoAdmitido } from '../../dominio/motivo-y-fecha-de-venta.js';
import type { ClaseDeCaja } from '../../dominio/caja.js';
import type { PagoParaGuardar } from './puertos-de-ventas.js';

export interface LineaDePedido extends Omit<LineaPorDescargar, 'loteId'> {
  id: string;
  productoId: string;
}

/** Lo que hace falta para entregar un pedido; la fila queda bloqueada. */
export interface PedidoPorEntregar {
  id: string;
  estado: 'vigente' | 'anulada';
  entrega: 'entregada' | 'pendiente';
  clase: 'formal' | 'control';
  condicion: CondicionDeVenta;
  cajaId: string;
  claseDeCaja: ClaseDeCaja;
  clienteId: string | null;
  numeroImpreso: string;
  total: string;
  motivoDeControl: MotivoAdmitido | null;
  motivoDeControlTexto: string | null;
  lineas: LineaDePedido[];
  /** Los pagos vigentes: el anticipo. */
  pagadoEnCentavos: number;
}

export interface DatosDeLaEntrega {
  entregadaEn: Date;
  motivoDeControl: MotivoAdmitido | null;
  motivoDeControlTexto: string | null;
  documentoDeInventarioId: string | null;
  costoAlRegistrar: string | null;
  lineas: { id: string; estado: 'hecha' | 'pendiente'; costo: string | null }[];
}

export interface RepositorioDePedidos {
  bloquear(ventaId: string): Promise<PedidoPorEntregar | null>;
  entregar(ventaId: string, datos: DatosDeLaEntrega): Promise<void>;
  /** Los pagos que se reciben al entregar, en el turno abierto de la caja del pedido. */
  agregarPagos(pedido: PedidoPorEntregar, turnoId: string, pagos: readonly PagoParaGuardar[]): Promise<void>;
}

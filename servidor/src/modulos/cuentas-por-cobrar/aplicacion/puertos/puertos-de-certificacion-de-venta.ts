import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type { EmisorDeDocumento } from '../../../core/contratos/facturacion-fel.contratos.js';
import type { PedidoDeEmision } from '../../../core/contratos/facturacion-fel-ordenes.contratos.js';
import type { RevisionDeFacturaPorEmitir } from '../../../core/contratos/libro-de-ventas-facturas-de-venta.contratos.js';
import type { PlazoDeEmision } from '../../dominio/plazo-de-emision.js';
import type { CondicionDeVenta } from '../../dominio/condicion-de-venta.js';
import type { LineaPorCertificar } from '../../dominio/documento-por-certificar.js';
import type { TipoDeFacturaConCertificador } from '../../dominio/forma-con-certificador.js';
import type { FichaParaLaFactura, NitEnVentasMenores, ReceptorDeLaVenta } from '../../dominio/receptor-de-factura.js';

/** La venta guardada con lo que su factura necesita. */
export interface VentaPorCertificar {
  ventaId: string;
  tipoDte: TipoDeFacturaConCertificador;
  conexionId: string;
  localidadId: string;
  condicion: CondicionDeVenta;
  clienteId: string | null;
  receptor: ReceptorDeLaVenta;
  /** El día de la entrega; nulo en un pedido sin entregar. */
  fechaDeEntrega: string | null;
  totalCentavos: number;
  pagadoCentavos: number;
  regimenIva: string | null;
  lineas: LineaPorCertificar[];
}

export interface VentasPorCertificar {
  leer(ventaId: string): Promise<VentaPorCertificar>;
}

export interface ClientesDeFacturas {
  /** `null` si no existe o no se ve. */
  ficha(clienteId: string): Promise<(FichaParaLaFactura & { activo: boolean }) | null>;
}

export interface EmisoresDeFacturas {
  /** @throws RecursoNoEncontrado si el establecimiento no existe o quien vende no lo ve. */
  de(empresaId: string, localidadId: string): Promise<Omit<EmisorDeDocumento, 'regimenIva'>>;
}

export interface AjustesDeFacturas {
  topeDeConsumidorFinalCentavos(operador: Operador): Promise<number>;
  nitEnVentasMenores(operador: Operador): Promise<NitEnVentasMenores>;
  plazoDeEmision(operador: Operador): Promise<PlazoDeEmision>;
}

export type ResolucionDeLaRechazada =
  { como: 'venta_anulada' | 'cierre_con_motivo' } | { como: 'sustituida_fuera'; sustituta: string };

/** La solicitud de factura que ya tiene una venta, vista desde Ventas. */
export interface SolicitudesDeLaVenta {
  /**
   * La deja atrás para corregirla o anular la venta. @returns la solicitud que se reemplaza, si la había.
   * @throws SolicitudEnCurso si ya salió o pudo salir.
   */
  cerrar(operador: Operador, ventaId: string): Promise<string | null>;
  /** La factura que la SAT rechazó deja de estar sin resolver. */
  resolverRechazada(operador: Operador, ventaId: string, resolucion: ResolucionDeLaRechazada): Promise<void>;
}

/** Las órdenes al Libro de ventas y a Factura electrónica; corren en la transacción de la venta. */
export interface OrdenesDeCertificacion {
  revisarEnElLibro(operador: Operador, factura: RevisionDeFacturaPorEmitir): Promise<{ retencionesCentavos: number }>;
  revisarEmision(operador: Operador, pedido: PedidoDeEmision): Promise<void>;
  solicitarEmision(operador: Operador, pedido: PedidoDeEmision): Promise<void>;
}

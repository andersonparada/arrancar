import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import '../../core/contratos/facturacion-fel-ordenes.contratos.js';
import type { PedidoDeEmision } from '../../core/contratos/facturacion-fel-ordenes.contratos.js';
import '../../core/contratos/libro-de-ventas-facturas-de-venta.contratos.js';
import type { RevisionDeFacturaPorEmitir } from '../../core/contratos/libro-de-ventas-facturas-de-venta.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import { RECURSO_DE_LA_SOLICITUD } from '../aplicacion/apoyo/ventas/certificador/certificacion-de-la-venta.js';
import type {
  OrdenesDeCertificacion,
  ResolucionDeLaRechazada,
  SolicitudesDeLaVenta,
} from '../aplicacion/puertos/puertos-de-certificacion-de-venta.js';

export class OrdenesDeCertificacionEnMediador implements OrdenesDeCertificacion, SolicitudesDeLaVenta {
  async cerrar(operador: Operador, ventaId: string): Promise<string | null> {
    const dueno = { recurso: RECURSO_DE_LA_SOLICITUD, documentoId: ventaId };
    return (await mediador.enviar(operador, 'facturacion-fel.cerrar_del_documento', dueno)).reemplazaAId;
  }

  async resolverRechazada(operador: Operador, ventaId: string, resolucion: ResolucionDeLaRechazada): Promise<void> {
    const dueno = { recurso: RECURSO_DE_LA_SOLICITUD, documentoId: ventaId };
    await mediador.enviar(operador, 'facturacion-fel.resolver_rechazada', { ...dueno, ...resolucion });
  }

  revisarEnElLibro(operador: Operador, factura: RevisionDeFacturaPorEmitir) {
    return mediador.enviar(operador, 'libro-de-ventas.revisar_factura_por_emitir', factura);
  }

  async revisarEmision(operador: Operador, pedido: PedidoDeEmision): Promise<void> {
    await mediador.enviar(operador, 'facturacion-fel.revisar_emision', pedido);
  }

  async solicitarEmision(operador: Operador, pedido: PedidoDeEmision): Promise<void> {
    await mediador.enviar(operador, 'facturacion-fel.solicitar_emision', pedido);
  }
}

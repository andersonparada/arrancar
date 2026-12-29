import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import '../../core/contratos/facturacion-fel-ordenes.contratos.js';
import type { PedidoDeEmision } from '../../core/contratos/facturacion-fel-ordenes.contratos.js';
import '../../core/contratos/libro-de-ventas-facturas-de-venta.contratos.js';
import type { RevisionDeFacturaPorEmitir } from '../../core/contratos/libro-de-ventas-facturas-de-venta.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import type { OrdenesDeCertificacion } from '../aplicacion/puertos/puertos-de-certificacion-de-venta.js';

export class OrdenesDeCertificacionEnMediador implements OrdenesDeCertificacion {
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

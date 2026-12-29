import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import '../../core/contratos/facturacion-fel-ordenes.contratos.js';
import type { PedidoDeEmision } from '../../core/contratos/facturacion-fel-ordenes.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import { RECURSO_DE_NOTAS_DE_VENTA, type FacturasDeLasNotas } from '../aplicacion/apoyo/notas-de-venta/dependencias.js';
import { RECURSO_DE_LA_SOLICITUD } from '../aplicacion/apoyo/ventas/certificador/certificacion-de-la-venta.js';

const deLaNota = (notaId: string) => ({ recurso: RECURSO_DE_NOTAS_DE_VENTA, documentoId: notaId });

export class FacturasDeLasNotasEnMediador implements FacturasDeLasNotas {
  pedir(operador: Operador, pedido: PedidoDeEmision) {
    return mediador.enviar(operador, 'facturacion-fel.solicitar_emision', pedido);
  }

  deLaVenta(operador: Operador, ventaId: string) {
    const dueno = { recurso: RECURSO_DE_LA_SOLICITUD, documentoId: ventaId };
    return mediador.enviar(operador, 'facturacion-fel.estado_del_documento', dueno);
  }

  deLaNota(operador: Operador, notaId: string) {
    return mediador.enviar(operador, 'facturacion-fel.estado_del_documento', deLaNota(notaId));
  }

  archivo(operador: Operador, notaId: string, tipo: 'pdf' | 'xml') {
    const pedido = { ...deLaNota(notaId), tipo };
    return mediador.enviar(operador, 'facturacion-fel.archivo_del_documento', pedido);
  }

  async cerrar(operador: Operador, notaId: string) {
    await mediador.enviar(operador, 'facturacion-fel.cerrar_del_documento', deLaNota(notaId));
  }
}

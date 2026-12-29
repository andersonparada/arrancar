import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import '../../core/contratos/facturacion-fel-ordenes.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import { RECURSO_DE_LA_SOLICITUD } from '../aplicacion/apoyo/ventas/certificador/certificacion-de-la-venta.js';
import type { EscenariosDeExencion, FacturasDeVentas } from '../aplicacion/puertos/puertos-de-factura-electronica.js';

const dueno = (ventaId: string) => ({ recurso: RECURSO_DE_LA_SOLICITUD, documentoId: ventaId });

export class FacturasDeVentasEnMediador implements FacturasDeVentas {
  solicitud(operador: Operador, ventaId: string) {
    return mediador.enviar(operador, 'facturacion-fel.estado_del_documento', dueno(ventaId));
  }

  solicitudDeAnulacion(operador: Operador, ventaId: string) {
    const pedido = { ...dueno(ventaId), operacion: 'anular' as const };
    return mediador.enviar(operador, 'facturacion-fel.estado_del_documento', pedido);
  }

  archivo(operador: Operador, ventaId: string, tipo: 'pdf' | 'xml') {
    return mediador.enviar(operador, 'facturacion-fel.archivo_del_documento', { ...dueno(ventaId), tipo });
  }
}

export class EscenariosDeExencionEnMediador implements EscenariosDeExencion {
  /** Vacía con Factura electrónica apagada: nadie responde. */
  async listar(operador: Operador) {
    const [una] = await mediador.preguntarATodos(operador, 'facturacion-fel.escenarios_de_exencion', {});
    return una?.respuesta ?? [];
  }
}

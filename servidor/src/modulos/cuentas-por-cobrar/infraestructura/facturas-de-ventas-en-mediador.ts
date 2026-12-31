import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import '../../core/contratos/facturacion-fel-ordenes.contratos.js';
import '../../core/contratos/facturacion-fel-cambio.contratos.js';
import type { PedidoDeEmision } from '../../core/contratos/facturacion-fel-ordenes.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import {
  RECURSO_DE_LA_NOTA,
  type SolicitudesDeNotas,
} from '../aplicacion/apoyo/devoluciones-de-venta/certificada/dependencias.js';
import { RECURSO_DE_LA_SOLICITUD } from '../aplicacion/apoyo/ventas/certificador/certificacion-de-la-venta.js';
import type { EscenariosDeExencion, FacturasDeVentas } from '../aplicacion/puertos/puertos-de-factura-electronica.js';

const dueno = (ventaId: string) => ({ recurso: RECURSO_DE_LA_SOLICITUD, documentoId: ventaId });
const duenoDeLaNota = (tramiteId: string) => ({ recurso: RECURSO_DE_LA_NOTA, documentoId: tramiteId });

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

  /** También con Factura electrónica apagada. */
  async xmlGuardado(operador: Operador, ventaId: string) {
    const [una] = await mediador.preguntarATodosLosInstalados(operador, 'facturacion-fel.xml_guardado', dueno(ventaId));
    return una?.respuesta ?? null;
  }
}

export class EscenariosDeExencionEnMediador implements EscenariosDeExencion {
  /** Vacía con Factura electrónica apagada: nadie responde. */
  async listar(operador: Operador) {
    const [una] = await mediador.preguntarATodos(operador, 'facturacion-fel.escenarios_de_exencion', {});
    return una?.respuesta ?? [];
  }
}

export class SolicitudesDeNotasEnMediador implements SolicitudesDeNotas {
  pedir(operador: Operador, pedido: PedidoDeEmision) {
    return mediador.enviar(operador, 'facturacion-fel.solicitar_emision', pedido);
  }

  deLaVenta(operador: Operador, ventaId: string) {
    return mediador.enviar(operador, 'facturacion-fel.estado_del_documento', dueno(ventaId));
  }

  async cerrar(operador: Operador, tramiteId: string): Promise<void> {
    await mediador.enviar(operador, 'facturacion-fel.cerrar_del_documento', duenoDeLaNota(tramiteId));
  }

  /** La de la nota de un trámite de devolución. */
  deLaNota(operador: Operador, tramiteId: string) {
    return mediador.enviar(operador, 'facturacion-fel.estado_del_documento', duenoDeLaNota(tramiteId));
  }

  archivoDeLaNota(operador: Operador, tramiteId: string, tipo: 'pdf' | 'xml') {
    const pedido = { ...duenoDeLaNota(tramiteId), tipo };
    return mediador.enviar(operador, 'facturacion-fel.archivo_del_documento', pedido);
  }
}

import { RecursoNoEncontrado } from '../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import '../../core/contratos/facturacion-fel-ordenes.contratos.js';
import '../../core/contratos/libro-de-ventas-facturas-de-venta.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import { RECURSO_DE_LA_SOLICITUD } from '../aplicacion/apoyo/ventas/certificador/certificacion-de-la-venta.js';
import type { AnulacionesDelCertificador } from '../aplicacion/puertos/puertos-de-tramites-fel.js';

export class AnulacionesDelCertificadorEnMediador implements AnulacionesDelCertificador {
  revisarEnElLibro(operador: Operador, documentoId: string) {
    return mediador.enviar(operador, 'libro-de-ventas.revisar_anulacion_de_factura', { documentoId });
  }

  avisosDeLaNota(operador: Operador, nota: { documentoId: string; tipoDte: 'NCRE' | 'NABN'; fechaEmision: string }) {
    return mediador.enviar(operador, 'libro-de-ventas.avisar_de_nota_de_una_venta', nota);
  }

  async pedir(operador: Operador, anulacion: { ventaId: string; motivo: string; anuladoEn: string }): Promise<string> {
    const { ventaId, motivo, anuladoEn } = anulacion;
    const dueno = { recurso: RECURSO_DE_LA_SOLICITUD, documentoId: ventaId };
    const emision = await mediador.enviar(operador, 'facturacion-fel.estado_del_documento', dueno);
    if (!emision) throw new RecursoNoEncontrado('La factura');
    const pedido = { ...dueno, solicitudId: emision.solicitudId, motivo, anuladoEn };
    return (await mediador.enviar(operador, 'facturacion-fel.solicitar_anulacion', pedido)).solicitudId;
  }

  async atenderRechazadas(operador: Operador, ventaId: string): Promise<void> {
    const dueno = { recurso: RECURSO_DE_LA_SOLICITUD, documentoId: ventaId, operacion: 'anular' as const };
    await mediador.enviar(operador, 'facturacion-fel.cerrar_del_documento', dueno);
  }

  async seCancelo(operador: Operador, solicitudId: string): Promise<boolean> {
    const { estado } = await mediador.enviar(operador, 'facturacion-fel.estado', { solicitudId });
    return estado === 'cancelada';
  }
}

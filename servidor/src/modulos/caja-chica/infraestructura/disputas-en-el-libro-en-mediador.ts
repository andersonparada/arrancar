import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import '../../core/contratos/libro-de-compras.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import type { DisputasEnElLibro } from '../aplicacion/puertos/puertos-de-comprobantes.js';

const ORIGEN = 'caja-chica';

/** Las órdenes de la disputa van a Libro de compras por el mediador: este módulo no importa nada del otro. */
export class DisputasEnElLibroEnMediador implements DisputasEnElLibro {
  async abrir(
    operador: Operador,
    disputa: { documentoId: string; motivo: string; pruebaDePago: string },
  ): Promise<void> {
    await mediador.enviar(operador, 'libro-de-compras.abrir_disputa', { ...disputa, origen: ORIGEN });
  }

  retirar(operador: Operador, { documentoId, motivo }: { documentoId: string; motivo: string }): Promise<void> {
    return mediador.enviar(operador, 'libro-de-compras.cerrar_disputa', {
      documentoId,
      resultado: 'retirada',
      motivo,
      origen: ORIGEN,
    });
  }

  aclarar(
    operador: Operador,
    { documentoId, motivo, documentoNuevoId }: { documentoId: string; motivo: string; documentoNuevoId: string },
  ): Promise<void> {
    return mediador.enviar(operador, 'libro-de-compras.cerrar_disputa', {
      documentoId,
      resultado: 'aclarada',
      motivo,
      documentoNuevoId,
      origen: ORIGEN,
    });
  }
}

import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import '../../core/contratos/libro-de-ventas.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import type { LibroDeVentasProcesado } from '../aplicacion/puertos/puertos-de-aplicaciones.js';

/** La orden a Libro de ventas va por el mediador: este módulo no importa nada del otro. */
export class LibroDeVentasEnMediador implements LibroDeVentasProcesado {
  marcar(operador: Operador, documentoId: string, procesado: boolean): Promise<void> {
    return mediador.enviar(operador, 'libro-de-ventas.marcar_procesado', { documentoId, procesado });
  }
}

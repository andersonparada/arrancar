import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import '../../core/contratos/inventarios-produccion.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import type { RepartosDeInventarios } from '../aplicacion/puertos/repartos-de-inventarios.js';

/** Los repartos van por el mediador: este módulo no importa nada de Inventarios. */
export class RepartosDeInventariosEnMediador implements RepartosDeInventarios {
  async deDocumentos(operador: Operador, documentoIds: string[]) {
    const { repartos } = await mediador.enviar(operador, 'inventarios.repartos_de_documentos', { documentoIds });
    return repartos;
  }
}

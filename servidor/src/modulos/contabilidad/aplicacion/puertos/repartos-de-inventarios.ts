import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type { RepartoDeAjusteDeCosto } from '../../../core/contratos/inventarios-produccion.contratos.js';

/** Lo que Inventarios sabe del reparto de sus costos adicionales y rebajas. */
export interface RepartosDeInventarios {
  deDocumentos(
    operador: Operador,
    documentoIds: string[],
  ): Promise<Array<RepartoDeAjusteDeCosto & { documentoId: string }>>;
}

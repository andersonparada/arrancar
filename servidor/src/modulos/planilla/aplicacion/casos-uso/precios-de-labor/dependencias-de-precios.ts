import type { CompletarPendientesDePrecio } from './completar-pendientes.js';
import type { DependenciasDeLabores } from '../labores/dependencias-de-labores.js';
import type { MinimosDeLabores } from '../../puertos/puertos-de-labores.js';

export const RECURSO_DE_PRECIOS = 'planilla.precios-de-labor';

export interface DependenciasDePrecios extends DependenciasDeLabores {
  minimos: MinimosDeLabores;
  /** Lo que los días dejaron esperando un precio. */
  pendientes: Pick<CompletarPendientesDePrecio, 'tomarDias' | 'completar'>;
}

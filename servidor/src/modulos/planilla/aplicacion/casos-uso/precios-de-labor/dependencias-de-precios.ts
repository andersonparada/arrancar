import type { DependenciasDeLabores } from '../labores/dependencias-de-labores.js';
import type { MinimosDeLabores } from '../../puertos/puertos-de-labores.js';

export const RECURSO_DE_PRECIOS = 'planilla.precios-de-labor';

export interface DependenciasDePrecios extends DependenciasDeLabores {
  minimos: MinimosDeLabores;
}

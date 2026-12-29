import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { InventarioParaOrdenes } from '../../puertos/inventario-para-ordenes.js';
import type { RepositorioDePreparaciones } from '../../puertos/repositorio-de-preparaciones.js';
import type { RepositorioDeRecetas } from '../../puertos/repositorio-de-recetas.js';

export interface DependenciasDePreparar {
  unidadDeTrabajo: UnidadDeTrabajo;
  recetas: Pick<
    RepositorioDeRecetas,
    'recetasAlVender' | 'articulosAlVender' | 'versiones' | 'version' | 'nombresDeArticulos'
  >;
  preparaciones: RepositorioDePreparaciones;
  inventario: Pick<InventarioParaOrdenes, 'medir' | 'tomarCandados' | 'proponerLotes'>;
}

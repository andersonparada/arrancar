import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { RepositorioDeConexiones } from '../../puertos/repositorio-de-conexiones.js';

export interface DependenciasDeConexion {
  unidadDeTrabajo: UnidadDeTrabajo;
  repositorio: RepositorioDeConexiones;
  auditoria: Auditoria;
}

export const RECURSO_DE_CONEXIONES = 'facturacion-fel.conexiones';

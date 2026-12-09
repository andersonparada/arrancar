import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { ConsultasDeDatosDeInsumos, RepositorioDatosDeInsumos } from '../../puertos/datos-de-insumos.js';

/** Lo que usan los casos de uso de los datos de insumos. */
export interface DependenciasDeDatosDeInsumos {
  unidadDeTrabajo: UnidadDeTrabajo;
  repositorio: RepositorioDatosDeInsumos;
  consultas: ConsultasDeDatosDeInsumos;
  auditoria: Auditoria;
}

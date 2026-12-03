import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { ConfiguracionDeControles } from '../../puertos/puertos-de-controles.js';

/** Lo que usan los casos de uso de los controles. */
export interface DependenciasDeControles {
  unidadDeTrabajo: UnidadDeTrabajo;
  auditoria: Auditoria;
  configuracion: ConfiguracionDeControles;
}

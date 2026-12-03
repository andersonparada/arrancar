import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { PermisosDeUsuario } from '../../../../core/identidad/aplicacion/puertos/contextos-vecinos.js';
import type { AsignacionesDeCajas } from '../../puertos/asignaciones-de-cajas.js';
import type { ConsultasDeCajas } from '../../puertos/puertos-de-cajas.js';

/** Lo que usan los casos de uso de la ventana de accesos a cajas. */
export interface DependenciasDeAccesos {
  unidadDeTrabajo: UnidadDeTrabajo;
  auditoria: Auditoria;
  consultas: ConsultasDeCajas;
  asignaciones: AsignacionesDeCajas;
  permisosDeUsuario: PermisosDeUsuario;
}

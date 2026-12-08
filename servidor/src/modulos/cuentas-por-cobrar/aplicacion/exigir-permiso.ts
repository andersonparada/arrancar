import { AccesoDenegado } from '../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import type { PermisosDeUsuario } from '../../core/identidad/aplicacion/puertos/contextos-vecinos.js';
import { tienePermiso } from './tiene-permiso.js';

/** Si el operador tiene el permiso con alguno de sus roles o asignado directo. */
export async function operadorTienePermiso(
  permisosDeUsuario: PermisosDeUsuario,
  operador: Operador,
  permiso: string,
): Promise<boolean> {
  return tienePermiso(await permisosDeUsuario.enCuenta(operador.usuarioId, operador.cuentaId), permiso);
}

/**
 * Para rutas que sirven a varias acciones con una sola dirección: el caso de uso exige el permiso de la acción real.
 * @throws AccesoDenegado si el operador no lo tiene.
 */
export async function exigirPermiso(
  permisosDeUsuario: PermisosDeUsuario,
  operador: Operador,
  permiso: string,
): Promise<void> {
  if (!(await operadorTienePermiso(permisosDeUsuario, operador, permiso))) throw new AccesoDenegado();
}

import type { AsignacionesDelUsuario } from '../../core/identidad/aplicacion/permisos-efectivos.js';

export const PERMISO_VER_TODOS_LOS_GRUPOS = 'planilla.grupos-de-pago.ver-todos';

/** Un usuario ve todos los grupos de pago con un rol de acceso total o con el permiso `ver-todos` (de rol o directo). */
export function veTodosLosGrupos({ roles, directos }: AsignacionesDelUsuario): boolean {
  const dePermiso = (permisos: readonly string[]) => permisos.includes(PERMISO_VER_TODOS_LOS_GRUPOS);
  return dePermiso(directos) || roles.some((rol) => rol.accesoTotal || dePermiso(rol.permisos));
}

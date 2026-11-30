import type { AsignacionesDelUsuario } from '../../core/identidad/aplicacion/permisos-efectivos.js';

/** El recurso con alcance de las cajas (`app.alcance_total`). */
export const RECURSO_DE_CAJAS = 'cuentas-por-cobrar.cajas';

export const PERMISO_VER_TODAS_LAS_CAJAS = 'cuentas-por-cobrar.cajas.ver-todas';

/** Un usuario ve todas las cajas con un rol de acceso total o con el permiso `ver-todas` (de rol o directo). */
export function veTodasLasCajas({ roles, directos }: AsignacionesDelUsuario): boolean {
  const dePermiso = (permisos: readonly string[]) => permisos.includes(PERMISO_VER_TODAS_LAS_CAJAS);
  return dePermiso(directos) || roles.some((rol) => rol.accesoTotal || dePermiso(rol.permisos));
}

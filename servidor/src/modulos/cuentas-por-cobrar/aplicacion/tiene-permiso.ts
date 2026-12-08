import type { AsignacionesDelUsuario } from '../../core/identidad/aplicacion/permisos-efectivos.js';

/** Un usuario tiene el permiso con un rol de acceso total, con un rol que lo trae o asignado directo. */
export function tienePermiso({ roles, directos }: AsignacionesDelUsuario, permiso: string): boolean {
  return directos.includes(permiso) || roles.some((rol) => rol.accesoTotal || rol.permisos.includes(permiso));
}

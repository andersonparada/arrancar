import { permisosDeUsuario } from '../../core/autorizacion/contexto.js';
import type { Operador } from '../../core/compartido/aplicacion/operador.js';

/** Si el operador tiene el permiso en su cuenta: con un rol que lo trae o de acceso total, o asignado directo. */
export async function tienePermisoEnLaCuenta({ usuarioId, cuentaId }: Operador, permiso: string): Promise<boolean> {
  const { roles, directos } = await permisosDeUsuario.enCuenta(usuarioId, cuentaId);
  return directos.includes(permiso) || roles.some((rol) => rol.accesoTotal || rol.permisos.includes(permiso));
}

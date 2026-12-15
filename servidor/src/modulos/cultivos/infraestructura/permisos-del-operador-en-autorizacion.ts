import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import { permisosDeUsuario } from '../../core/autorizacion/contexto.js';
import type { PermisosDelOperador } from '../aplicacion/puertos/reapertura-de-activos-fijos.js';

/** Si el operador tiene el permiso en su cuenta: con un rol que lo trae o de acceso total, o asignado directo. */
export class PermisosDelOperadorEnAutorizacion implements PermisosDelOperador {
  async tiene(operador: Operador, permiso: string): Promise<boolean> {
    const { roles, directos } = await permisosDeUsuario.enCuenta(operador.usuarioId, operador.cuentaId);
    return directos.includes(permiso) || roles.some((rol) => rol.accesoTotal || rol.permisos.includes(permiso));
  }
}

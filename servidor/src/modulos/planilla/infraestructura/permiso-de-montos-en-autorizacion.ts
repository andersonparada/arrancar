import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import type { PermisosDeUsuario } from '../../core/identidad/aplicacion/puertos/contextos-vecinos.js';
import type { PermisoDeMontos } from '../aplicacion/puertos/puertos-de-saldos-iniciales.js';

const PERMISO_VER_MONTOS = 'planilla.montos.ver';

/** Lee los roles y permisos del usuario en su cuenta: tiene el permiso con un rol de acceso total, un rol que lo trae o directo. */
export class PermisoDeMontosEnAutorizacion implements PermisoDeMontos {
  constructor(private readonly permisos: PermisosDeUsuario) {}

  async puedeVer(operador: Operador): Promise<boolean> {
    if (operador.esSuperacceso) return true;
    const { roles, directos } = await this.permisos.enCuenta(operador.usuarioId, operador.cuentaId);
    return (
      directos.includes(PERMISO_VER_MONTOS) ||
      roles.some((rol) => rol.accesoTotal || rol.permisos.includes(PERMISO_VER_MONTOS))
    );
  }
}

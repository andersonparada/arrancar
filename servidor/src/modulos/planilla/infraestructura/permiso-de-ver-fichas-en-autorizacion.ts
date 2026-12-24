import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import type { PermisosDeUsuario } from '../../core/identidad/aplicacion/puertos/contextos-vecinos.js';
import type { PermisoDeVerFichas } from '../aplicacion/puertos/puertos-de-provisiones.js';

const PERMISO_DE_VER_FICHAS = 'planilla.trabajadores.ver';

/** Soporte, o quien tiene el permiso en la cuenta (directo, por un rol o por acceso total). */
export class PermisoDeVerFichasEnAutorizacion implements PermisoDeVerFichas {
  constructor(private readonly permisos: PermisosDeUsuario) {}

  async puedeVer(operador: Operador): Promise<boolean> {
    if (operador.esSuperacceso) return true;
    const { roles, directos } = await this.permisos.enCuenta(operador.usuarioId, operador.cuentaId);
    return (
      directos.includes(PERMISO_DE_VER_FICHAS) ||
      roles.some((rol) => rol.accesoTotal || rol.permisos.includes(PERMISO_DE_VER_FICHAS))
    );
  }
}

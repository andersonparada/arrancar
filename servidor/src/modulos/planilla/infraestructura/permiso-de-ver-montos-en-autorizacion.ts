import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import type { PermisosDeUsuario } from '../../core/identidad/aplicacion/puertos/contextos-vecinos.js';

const PERMISO_DE_VER_MONTOS = 'planilla.montos.ver';

/** Para lo que se responde a otro módulo, sin la solicitud a mano: soporte, o quien tiene el permiso en la cuenta. */
export class PermisoDeVerMontosEnAutorizacion {
  constructor(private readonly permisos: PermisosDeUsuario) {}

  async puedeVer(operador: Operador): Promise<boolean> {
    if (operador.esSuperacceso) return true;
    const { roles, directos } = await this.permisos.enCuenta(operador.usuarioId, operador.cuentaId);
    return (
      directos.includes(PERMISO_DE_VER_MONTOS) ||
      roles.some((rol) => rol.accesoTotal || rol.permisos.includes(PERMISO_DE_VER_MONTOS))
    );
  }
}

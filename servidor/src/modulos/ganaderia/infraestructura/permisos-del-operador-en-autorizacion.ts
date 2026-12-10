import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import type { PermisosDeUsuario } from '../../core/identidad/aplicacion/puertos/contextos-vecinos.js';
import type { PermisosDelOperador } from '../aplicacion/puertos/eventos-de-jornadas.js';

/**
 * Los permisos del operador según sus roles y sus asignaciones directas en la cuenta (el servidor los valida siempre;
 * ocultar un botón no basta). El superacceso entra a todo lo de su empresa de trabajo.
 */
export class PermisosDelOperadorEnAutorizacion implements PermisosDelOperador {
  constructor(private readonly permisosDeUsuario: PermisosDeUsuario) {}

  async tiene(operador: Operador, permiso: string): Promise<boolean> {
    if (operador.esSuperacceso) return true;
    const { roles, directos } = await this.permisosDeUsuario.enCuenta(operador.usuarioId, operador.cuentaId);
    return directos.includes(permiso) || roles.some((rol) => rol.accesoTotal || rol.permisos.includes(permiso));
  }
}

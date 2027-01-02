import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import type { PermisosDeUsuario } from '../../core/identidad/aplicacion/puertos/contextos-vecinos.js';
import type { PermisosDelOperadorEnGrupo } from '../aplicacion/puertos/eventos-de-jornadas.js';

/**
 * Los permisos del operador según sus roles y sus asignaciones directas en la cuenta (el servidor los valida siempre;
 * ocultar un botón no basta). El superacceso entra a todo lo de su empresa de trabajo.
 */
export class PermisosDelOperadorEnAutorizacion implements PermisosDelOperadorEnGrupo {
  constructor(private readonly permisosDeUsuario: PermisosDeUsuario) {}

  async tiene(operador: Operador, permiso: string): Promise<boolean> {
    return (await this.cuales(operador, [permiso])).has(permiso);
  }

  async cuales(operador: Operador, permisos: readonly string[]): Promise<ReadonlySet<string>> {
    if (operador.esSuperacceso) return new Set(permisos);
    const { roles, directos } = await this.permisosDeUsuario.enCuenta(operador.usuarioId, operador.cuentaId);
    const suyo = (permiso: string) =>
      directos.includes(permiso) || roles.some((rol) => rol.accesoTotal || rol.permisos.includes(permiso));
    return new Set(permisos.filter(suyo));
  }
}

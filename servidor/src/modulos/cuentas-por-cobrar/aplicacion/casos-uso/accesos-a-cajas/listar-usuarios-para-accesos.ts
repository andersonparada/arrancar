import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UsuarioParaAccesosDto } from '../../dto/accesos-a-cajas.dto.js';
import { veTodasLasCajas } from '../../ve-todas-las-cajas.js';
import type { DependenciasDeAccesos } from '../../apoyo/accesos-a-cajas/dependencias-de-accesos.js';
import { CasoDeUsoConFuncion, exento } from '../../guardia-de-funciones.js';
import { unoPorUno } from '../../../../core/compartido/aplicacion/concurrencia.js';

type Dependencias = Pick<DependenciasDeAccesos, 'guardia' | 'asignaciones' | 'permisosDeUsuario'>;

/** Los usuarios de la empresa con sus roles y si ya ven todas las cajas. */
export class ListarUsuariosParaAccesos extends CasoDeUsoConFuncion<void, UsuarioParaAccesosDto[]> {
  readonly requisito = exento('Solo lee; no cambia nada');

  constructor(private readonly dependencias: Dependencias) {
    super(dependencias.guardia);
  }

  protected async correr(operador: Operador): Promise<UsuarioParaAccesosDto[]> {
    const { asignaciones, permisosDeUsuario } = this.dependencias;
    const miembros = await asignaciones.miembros();
    return unoPorUno(miembros, async (miembro) => {
      const asignadas = await permisosDeUsuario.enCuenta(miembro.usuarioId, operador.cuentaId);
      const roles = asignadas.roles.map((rol) => rol.nombre).sort((a, b) => a.localeCompare(b, 'es'));
      return { ...miembro, roles, veTodas: veTodasLasCajas(asignadas) };
    });
  }
}

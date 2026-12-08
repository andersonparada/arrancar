import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { DependenciasDeAccesos } from '../../apoyo/accesos-a-cajas/dependencias-de-accesos.js';
import { CasoDeUsoConFuncion, exento } from '../../guardia-de-funciones.js';

type Dependencias = Pick<DependenciasDeAccesos, 'guardia' | 'asignaciones'>;

/** Las cajas asignadas a un usuario de la empresa. */
export class ObtenerAccesosDeUsuario extends CasoDeUsoConFuncion<string, string[]> {
  readonly requisito = exento('Solo lee; no cambia nada');

  constructor(private readonly dependencias: Dependencias) {
    super(dependencias.guardia);
  }

  /** @throws RecursoNoEncontrado si el usuario no trabaja en la empresa. */
  protected async correr(operador: Operador, usuarioId: string): Promise<string[]> {
    const { asignaciones } = this.dependencias;
    if (!(await asignaciones.miembro(usuarioId))) throw new RecursoNoEncontrado('El usuario');
    return asignaciones.cajaIdsDelUsuario(usuarioId);
  }
}

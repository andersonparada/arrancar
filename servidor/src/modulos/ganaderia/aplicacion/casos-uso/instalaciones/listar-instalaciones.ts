import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { InstalacionDto } from '../../dto/instalacion.dto.js';
import type { DependenciasDeInstalaciones } from './dependencias-de-instalaciones.js';

/** Las instalaciones de la empresa, ordenados por nombre. */
export class ListarInstalaciones {
  constructor(private readonly dependencias: Pick<DependenciasDeInstalaciones, 'unidadDeTrabajo' | 'consultas'>) {}

  ejecutar(operador: Operador): Promise<InstalacionDto[]> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, () => consultas.listar());
  }
}

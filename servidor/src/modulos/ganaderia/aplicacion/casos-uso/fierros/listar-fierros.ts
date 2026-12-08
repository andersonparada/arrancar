import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { FierroDto } from '../../dto/fierro.dto.js';
import type { DependenciasDeFierros } from './dependencias-de-fierros.js';

/** Los fierros de la empresa, ordenados por nombre. */
export class ListarFierros {
  constructor(private readonly dependencias: Pick<DependenciasDeFierros, 'unidadDeTrabajo' | 'consultas'>) {}

  ejecutar(operador: Operador): Promise<FierroDto[]> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, () => consultas.listar());
  }
}

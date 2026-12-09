import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { FierroDto } from '../../dto/fierro.dto.js';
import type { DependenciasDeFierros } from './dependencias-de-fierros.js';

export class ObtenerFierro {
  constructor(private readonly dependencias: Pick<DependenciasDeFierros, 'unidadDeTrabajo' | 'consultas'>) {}

  /** @throws RecursoNoEncontrado si no existe o no es de la empresa. */
  ejecutar(operador: Operador, fierroId: string): Promise<FierroDto> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, () => consultas.obtener(fierroId));
  }
}

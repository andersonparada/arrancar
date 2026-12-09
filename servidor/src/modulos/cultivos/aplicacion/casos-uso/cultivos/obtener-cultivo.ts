import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { CultivoDto } from '../../dto/cultivo.dto.js';
import type { DependenciasDeCultivos } from './dependencias-de-cultivos.js';

export class ObtenerCultivo {
  constructor(private readonly dependencias: Pick<DependenciasDeCultivos, 'unidadDeTrabajo' | 'consultas'>) {}

  /** @throws RecursoNoEncontrado si no existe o no es de la empresa. */
  ejecutar(operador: Operador, cultivoId: string): Promise<CultivoDto> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, () => consultas.obtener(cultivoId));
  }
}

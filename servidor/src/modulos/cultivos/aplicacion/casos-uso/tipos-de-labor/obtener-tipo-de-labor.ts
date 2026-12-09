import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { TipoDeLaborDto } from '../../dto/tipo-de-labor.dto.js';
import type { DependenciasDeTiposDeLabor } from './dependencias-de-tipos-de-labor.js';

export class ObtenerTipoDeLabor {
  constructor(private readonly dependencias: Pick<DependenciasDeTiposDeLabor, 'unidadDeTrabajo' | 'consultas'>) {}

  /** @throws RecursoNoEncontrado si no existe o no es de la empresa. */
  ejecutar(operador: Operador, tipoDeLaborId: string): Promise<TipoDeLaborDto> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, () => consultas.obtener(tipoDeLaborId));
  }
}

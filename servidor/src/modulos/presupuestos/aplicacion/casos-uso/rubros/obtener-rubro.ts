import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { RubroDto } from '../../dto/rubro.dto.js';
import type { DependenciasDeRubros } from './dependencias-de-rubros.js';

export class ObtenerRubro {
  constructor(private readonly dependencias: Pick<DependenciasDeRubros, 'unidadDeTrabajo' | 'consultas'>) {}

  /** @throws RecursoNoEncontrado si no existe o no es de la empresa. */
  ejecutar(operador: Operador, rubroId: string): Promise<RubroDto> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, () => consultas.obtener(rubroId));
  }
}

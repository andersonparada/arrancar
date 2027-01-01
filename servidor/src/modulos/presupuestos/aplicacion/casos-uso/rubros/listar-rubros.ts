import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { RubroDto } from '../../dto/rubro.dto.js';
import type { DependenciasDeRubros } from './dependencias-de-rubros.js';

/** Los rubros de la empresa, ordenados por nombre. */
export class ListarRubros {
  constructor(private readonly dependencias: Pick<DependenciasDeRubros, 'unidadDeTrabajo' | 'consultas'>) {}

  ejecutar(operador: Operador): Promise<RubroDto[]> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, () => consultas.listar());
  }
}

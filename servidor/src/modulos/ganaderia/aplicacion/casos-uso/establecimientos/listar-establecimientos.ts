import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { EstablecimientoDto } from '../../dto/establecimiento.dto.js';
import type { DependenciasDeEstablecimientos } from './dependencias-de-establecimientos.js';

/** Los establecimientos de la empresa, ordenados por cue. */
export class ListarEstablecimientos {
  constructor(private readonly dependencias: Pick<DependenciasDeEstablecimientos, 'unidadDeTrabajo' | 'consultas'>) {}

  ejecutar(operador: Operador): Promise<EstablecimientoDto[]> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, () => consultas.listar());
  }
}

import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { EstablecimientoDto } from '../../dto/establecimiento.dto.js';
import type { DependenciasDeEstablecimientos } from './dependencias-de-establecimientos.js';

export class ObtenerEstablecimiento {
  constructor(private readonly dependencias: Pick<DependenciasDeEstablecimientos, 'unidadDeTrabajo' | 'consultas'>) {}

  /** @throws RecursoNoEncontrado si no existe o no es de la empresa. */
  ejecutar(operador: Operador, establecimientoId: string): Promise<EstablecimientoDto> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, () => consultas.obtener(establecimientoId));
  }
}

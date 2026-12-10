import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { FichaDeTrasladoDto } from '../../dto/traslado.dto.js';
import type { DependenciasDeTraslados } from './dependencias-de-traslados.js';

export class ObtenerTraslado {
  constructor(private readonly dependencias: Pick<DependenciasDeTraslados, 'unidadDeTrabajo' | 'consultas'>) {}

  /** El traslado con los animales que movió. @throws RecursoNoEncontrado si no existe o no se ve. */
  ejecutar(operador: Operador, trasladoId: string): Promise<FichaDeTrasladoDto> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, () => consultas.ficha(trasladoId));
  }
}

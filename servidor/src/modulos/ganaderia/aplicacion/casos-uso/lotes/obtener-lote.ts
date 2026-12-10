import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { FichaDeLoteDto } from '../../dto/lote.dto.js';
import type { DependenciasDeLotes } from './dependencias-de-lotes.js';

export class ObtenerLote {
  constructor(private readonly dependencias: Pick<DependenciasDeLotes, 'unidadDeTrabajo' | 'consultas'>) {}

  /** El lote con los animales que tiene hoy. @throws RecursoNoEncontrado si no existe o no se ve. */
  ejecutar(operador: Operador, loteId: string): Promise<FichaDeLoteDto> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, () => consultas.ficha(loteId));
  }
}

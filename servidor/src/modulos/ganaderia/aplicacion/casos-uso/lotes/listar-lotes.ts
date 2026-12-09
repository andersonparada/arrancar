import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { LoteDto } from '../../dto/lote.dto.js';
import type { FiltroDeLotes } from '../../puertos/consultas-lotes.js';
import type { DependenciasDeLotes } from './dependencias-de-lotes.js';

/** Los lotes de las fincas que el operador ve, ordenados por nombre. */
export class ListarLotes {
  constructor(private readonly dependencias: Pick<DependenciasDeLotes, 'unidadDeTrabajo' | 'consultas'>) {}

  ejecutar(operador: Operador, filtro: FiltroDeLotes = {}): Promise<LoteDto[]> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, () => consultas.listar(filtro));
  }
}

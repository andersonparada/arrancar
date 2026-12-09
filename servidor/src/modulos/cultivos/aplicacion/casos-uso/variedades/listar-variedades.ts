import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { VariedadDto } from '../../dto/variedad.dto.js';
import type { DependenciasDeVariedades } from './dependencias-de-variedades.js';

/** Las variedades de un cultivo, ordenadas por nombre. */
export class ListarVariedades {
  constructor(private readonly dependencias: Pick<DependenciasDeVariedades, 'unidadDeTrabajo' | 'consultas'>) {}

  /** @throws RecursoNoEncontrado si el cultivo no existe o no es de la empresa. */
  ejecutar(operador: Operador, cultivoId: string): Promise<VariedadDto[]> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, () => consultas.listarDeCultivo(cultivoId));
  }
}

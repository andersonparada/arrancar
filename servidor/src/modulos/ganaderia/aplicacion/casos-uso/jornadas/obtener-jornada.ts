import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { JornadaDto } from '../../dto/jornada.dto.js';
import type { DependenciasDeJornadas } from './dependencias-de-jornadas.js';

export class ObtenerJornada {
  constructor(private readonly dependencias: Pick<DependenciasDeJornadas, 'unidadDeTrabajo' | 'consultas'>) {}

  /** @throws RecursoNoEncontrado si no existe o no se ve. */
  ejecutar(operador: Operador, jornadaId: string): Promise<JornadaDto> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, () => consultas.obtener(jornadaId));
  }
}

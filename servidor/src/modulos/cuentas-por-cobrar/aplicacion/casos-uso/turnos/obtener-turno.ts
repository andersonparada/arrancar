import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { TurnoDto } from '../../dto/turno.dto.js';
import type { DependenciasDeTurnos } from './dependencias-de-turnos.js';

type Dependencias = Pick<DependenciasDeTurnos, 'unidadDeTrabajo' | 'consultas'>;

export class ObtenerTurno {
  constructor(private readonly dependencias: Dependencias) {}

  /** @throws RecursoNoEncontrado si no existe o el operador no ve su caja. */
  ejecutar(operador: Operador, turnoId: string): Promise<TurnoDto> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, () => consultas.obtener(turnoId));
  }
}

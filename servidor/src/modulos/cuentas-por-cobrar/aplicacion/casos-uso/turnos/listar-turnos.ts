import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { FiltroDeTurnos, TurnoDto } from '../../dto/turno.dto.js';
import type { DependenciasDeTurnos } from './dependencias-de-turnos.js';

type Dependencias = Pick<DependenciasDeTurnos, 'unidadDeTrabajo' | 'consultas'>;

/** Los turnos de las cajas que el operador ve, del más reciente al más antiguo. */
export class ListarTurnos {
  constructor(private readonly dependencias: Dependencias) {}

  ejecutar(operador: Operador, filtro: FiltroDeTurnos): Promise<TurnoDto[]> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, () => consultas.listar(filtro));
  }
}

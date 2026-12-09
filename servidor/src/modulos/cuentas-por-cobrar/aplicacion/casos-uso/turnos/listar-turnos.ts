import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { FiltroDeTurnos, TurnoDto } from '../../dto/turno.dto.js';
import type { DependenciasDeTurnos } from '../../apoyo/turnos/dependencias-de-turnos.js';
import { CasoDeUsoConFuncion, exento } from '../../guardia-de-funciones.js';

type Dependencias = Pick<DependenciasDeTurnos, 'guardia' | 'consultas'>;

/** Los turnos de las cajas que el operador ve, del más reciente al más antiguo. */
export class ListarTurnos extends CasoDeUsoConFuncion<FiltroDeTurnos, TurnoDto[]> {
  readonly requisito = exento('Solo lee; no cambia nada');

  constructor(private readonly dependencias: Dependencias) {
    super(dependencias.guardia);
  }

  protected async correr(operador: Operador, filtro: FiltroDeTurnos): Promise<TurnoDto[]> {
    const { consultas } = this.dependencias;
    return consultas.listar(filtro);
  }
}

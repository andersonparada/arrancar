import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { TurnoDto } from '../../dto/turno.dto.js';
import type { DependenciasDeTurnos } from '../../apoyo/turnos/dependencias-de-turnos.js';
import { CasoDeUsoConFuncion, exento } from '../../guardia-de-funciones.js';

type Dependencias = Pick<DependenciasDeTurnos, 'guardia' | 'consultas'>;

export class ObtenerTurno extends CasoDeUsoConFuncion<string, TurnoDto> {
  readonly requisito = exento('Solo lee; no cambia nada');

  constructor(private readonly dependencias: Dependencias) {
    super(dependencias.guardia);
  }

  /** @throws RecursoNoEncontrado si no existe o el operador no ve su caja. */
  protected async correr(operador: Operador, turnoId: string): Promise<TurnoDto> {
    const { consultas } = this.dependencias;
    return consultas.obtener(turnoId);
  }
}

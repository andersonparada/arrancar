import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { FiltroDeJornadas, JornadaDto } from '../../dto/jornada.dto.js';
import type { DependenciasDeJornadas } from './dependencias-de-jornadas.js';

/** Las jornadas de las fincas que el operador ve, de la más reciente a la más antigua. */
export class ListarJornadas {
  constructor(private readonly dependencias: Pick<DependenciasDeJornadas, 'unidadDeTrabajo' | 'consultas'>) {}

  ejecutar(operador: Operador, filtro: FiltroDeJornadas = {}): Promise<JornadaDto[]> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, () => consultas.listar(filtro));
  }
}

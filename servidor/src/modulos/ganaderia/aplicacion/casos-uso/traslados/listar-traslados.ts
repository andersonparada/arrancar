import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { FiltroDeTraslados, TrasladoDto } from '../../dto/traslado.dto.js';
import type { DependenciasDeTraslados } from './dependencias-de-traslados.js';

/** Los traslados de las fincas que el operador ve (con una de las dos puntas basta), del más reciente al más antiguo. */
export class ListarTraslados {
  constructor(private readonly dependencias: Pick<DependenciasDeTraslados, 'unidadDeTrabajo' | 'consultas'>) {}

  ejecutar(operador: Operador, filtro: FiltroDeTraslados = {}): Promise<TrasladoDto[]> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, () => consultas.listar(filtro));
  }
}

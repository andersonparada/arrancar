import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { CuotaDeLaListaDto, FiltrosDeCuotas } from '../../dto/cuota.dto.js';
import type { DependenciasDeCuotas } from './dependencias-de-cuotas.js';

export class ListarCuotas {
  constructor(private readonly dependencias: DependenciasDeCuotas) {}

  /** Las cuotas de los contratos que el operador ve (por empresa y por localidad), las más próximas primero. */
  ejecutar(operador: Operador, filtros: FiltrosDeCuotas): Promise<CuotaDeLaListaDto[]> {
    const { unidadDeTrabajo, consultasDeCuotas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, () => consultasDeCuotas.listar(filtros));
  }
}

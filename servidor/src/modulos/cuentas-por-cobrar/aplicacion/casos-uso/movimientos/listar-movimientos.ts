import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { FiltroDeMovimientos, MovimientoDeCajaDto } from '../../dto/movimiento.dto.js';
import type { DependenciasDeLecturaDeMovimientos } from './dependencias-de-movimientos.js';

export class ListarMovimientos {
  constructor(private readonly dependencias: DependenciasDeLecturaDeMovimientos) {}

  /** Solo los movimientos de las cajas que el operador ve. */
  ejecutar(operador: Operador, filtro: FiltroDeMovimientos): Promise<MovimientoDeCajaDto[]> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, () => consultas.listar(filtro));
  }
}

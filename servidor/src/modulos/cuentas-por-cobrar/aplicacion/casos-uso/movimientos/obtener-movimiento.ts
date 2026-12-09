import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { MovimientoDeCajaDto } from '../../dto/movimiento.dto.js';
import type { DependenciasDeLecturaDeMovimientos } from './dependencias-de-movimientos.js';

export class ObtenerMovimiento {
  constructor(private readonly dependencias: DependenciasDeLecturaDeMovimientos) {}

  /** @throws RecursoNoEncontrado si no existe o el operador no ve su caja. */
  ejecutar(operador: Operador, movimientoId: string): Promise<MovimientoDeCajaDto> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, () => consultas.obtener(movimientoId));
  }
}

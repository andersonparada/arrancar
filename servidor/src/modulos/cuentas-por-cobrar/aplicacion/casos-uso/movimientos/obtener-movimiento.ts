import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { MovimientoDeCajaDto } from '../../dto/movimiento.dto.js';
import type { DependenciasDeLecturaDeMovimientos } from '../../apoyo/movimientos/dependencias-de-movimientos.js';
import { CasoDeUsoConFuncion, exento } from '../../guardia-de-funciones.js';

export class ObtenerMovimiento extends CasoDeUsoConFuncion<string, MovimientoDeCajaDto> {
  readonly requisito = exento('Solo lee; no cambia nada');

  constructor(private readonly dependencias: DependenciasDeLecturaDeMovimientos) {
    super(dependencias.guardia);
  }

  /** @throws RecursoNoEncontrado si no existe o el operador no ve su caja. */
  protected async correr(operador: Operador, movimientoId: string): Promise<MovimientoDeCajaDto> {
    const { consultas } = this.dependencias;
    return consultas.obtener(movimientoId);
  }
}
